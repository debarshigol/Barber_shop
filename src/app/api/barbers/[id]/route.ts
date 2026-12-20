import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedOwner, hashPassword } from "@/lib/auth";

export const dynamic = "force-dynamic";

const serviceInputSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(2),
  price: z.coerce.number().int().min(1),
  durationMin: z.coerce.number().int().min(10).max(240).default(30),
  description: z.string().optional().default(""),
});

const updateBarberSchema = z.object({
  name: z.string().min(2).optional(),
  role: z.string().min(2).optional(),
  specialty: z.string().optional(),
  experienceYrs: z.coerce.number().int().min(0).max(50).optional(),
  bio: z.string().optional(),
  photoUrl: z.string().optional(),
  basePrice: z.coerce.number().int().min(1).optional(),
  rating: z.coerce.number().min(1).max(5).optional(),
  isAvailable: z.boolean().optional(),
  phone: z.string().optional(),
  loginEmail: z.string().optional(),
  password: z.string().optional(),
  services: z.array(serviceInputSchema).min(1).optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const barber = await prisma.barber.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      role: true,
      specialty: true,
      experienceYrs: true,
      bio: true,
      photoUrl: true,
      basePrice: true,
      rating: true,
      isAvailable: true,
      phone: true,
      loginEmail: true,
      services: { orderBy: { price: "asc" } },
    },
  });
  if (!barber) {
    return NextResponse.json({ error: "Barber not found." }, { status: 404 });
  }
  return NextResponse.json({ barber });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const owner = await getAuthenticatedOwner();
    if (!owner) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateBarberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid update payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { services, loginEmail, password, ...fields } = parsed.data;

    let nextLoginEmail: string | null | undefined = undefined;
    if (loginEmail !== undefined) {
      const cleaned = loginEmail.trim().toLowerCase();
      nextLoginEmail = cleaned || null;
      if (nextLoginEmail) {
        const conflict = await prisma.barber.findFirst({
          where: {
            id: { not: id },
            loginEmail: { equals: nextLoginEmail, mode: "insensitive" },
          },
        });
        if (conflict) {
          return NextResponse.json(
            { error: "That login email is already used by another barber." },
            { status: 409 }
          );
        }
      }
    }

    let nextPasswordHash: string | undefined = undefined;
    if (password && password.trim().length > 0) {
      if (password.trim().length < 4) {
        return NextResponse.json(
          { error: "Password must be at least 4 characters." },
          { status: 400 }
        );
      }
      nextPasswordHash = await hashPassword(password.trim());
    }

    const barber = await prisma.$transaction(async (tx) => {
      if (services) {
        await tx.barberService.deleteMany({ where: { barberId: id } });
        await tx.barberService.createMany({
          data: services.map((s) => ({
            barberId: id,
            name: s.name.trim(),
            price: s.price,
            durationMin: s.durationMin,
            description: s.description?.trim() || "",
          })),
        });
      }

      return tx.barber.update({
        where: { id },
        data: {
          ...fields,
          ...(nextLoginEmail !== undefined ? { loginEmail: nextLoginEmail } : {}),
          ...(nextPasswordHash ? { passwordHash: nextPasswordHash } : {}),
          basePrice:
            fields.basePrice ??
            (services ? Math.min(...services.map((s) => s.price)) : undefined),
        },
        select: {
          id: true,
          name: true,
          role: true,
          specialty: true,
          experienceYrs: true,
          bio: true,
          photoUrl: true,
          basePrice: true,
          rating: true,
          isAvailable: true,
          phone: true,
          loginEmail: true,
          services: { orderBy: { price: "asc" } },
        },
      });
    });

    revalidatePath("/");
    revalidatePath("/admin");
    revalidatePath("/admin/barbers");

    return NextResponse.json({ barber });
  } catch (err) {
    console.error("PATCH /api/barbers/[id] error:", err);
    return NextResponse.json({ error: "Failed to update barber." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const owner = await getAuthenticatedOwner();
    if (!owner) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    await prisma.barber.delete({ where: { id } });
    revalidatePath("/");
    revalidatePath("/admin");
    revalidatePath("/admin/barbers");
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/barbers/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete barber." }, { status: 500 });
  }
}
