import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedOwner, hashPassword } from "@/lib/auth";

export const dynamic = "force-dynamic";

const serviceInputSchema = z.object({
  name: z.string().min(2),
  price: z.coerce.number().int().min(1),
  durationMin: z.coerce.number().int().min(10).max(240).default(30),
  description: z.string().optional().default(""),
});

const createBarberSchema = z.object({
  name: z.string().min(2),
  role: z.string().min(2).default("Master Barber"),
  specialty: z.string().optional().default("Haircut & Beard"),
  experienceYrs: z.coerce.number().int().min(0).max(50).default(3),
  bio: z.string().optional().default(""),
  photoUrl: z.string().optional().default("/images/barber-arjun.jpg"),
  basePrice: z.coerce.number().int().min(1).default(350),
  rating: z.coerce.number().min(1).max(5).default(4.9),
  isAvailable: z.boolean().default(true),
  phone: z.string().optional().default(""),
  loginEmail: z.string().optional().default(""),
  password: z.string().optional().default(""),
  services: z.array(serviceInputSchema).min(1),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const includeUnavailable = searchParams.get("all") === "true";

    const barbers = await prisma.barber.findMany({
      where: includeUnavailable ? undefined : { isAvailable: true },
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
        createdAt: true,
        updatedAt: true,
        services: {
          orderBy: { price: "asc" },
        },
        _count: {
          select: { bookings: true },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json(
      { barbers },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err) {
    console.error("GET /api/barbers error:", err);
    return NextResponse.json({ error: "Failed to load barbers." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const owner = await getAuthenticatedOwner();
    if (!owner) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = createBarberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid barber details", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const minServicePrice = Math.min(...data.services.map((s) => s.price));
    const cleanEmail = data.loginEmail.trim().toLowerCase() || null;

    if (cleanEmail) {
      const exists = await prisma.barber.findFirst({
        where: { loginEmail: { equals: cleanEmail, mode: "insensitive" } },
      });
      if (exists) {
        return NextResponse.json(
          { error: "That login email is already assigned to another barber." },
          { status: 409 }
        );
      }
      if (data.password.trim().length < 4) {
        return NextResponse.json(
          { error: "Enter a password (min 4 characters) for barber login." },
          { status: 400 }
        );
      }
    }

    const passwordHash =
      data.password.trim().length >= 4
        ? await hashPassword(data.password.trim())
        : "";

    const barber = await prisma.barber.create({
      data: {
        name: data.name.trim(),
        role: data.role.trim(),
        specialty: data.specialty.trim(),
        experienceYrs: data.experienceYrs,
        bio: data.bio.trim(),
        photoUrl: data.photoUrl.trim() || "/images/barber-arjun.jpg",
        basePrice: data.basePrice || minServicePrice,
        rating: data.rating,
        isAvailable: data.isAvailable,
        phone: data.phone.trim(),
        loginEmail: cleanEmail,
        passwordHash,
        services: {
          create: data.services.map((s) => ({
            name: s.name.trim(),
            price: s.price,
            durationMin: s.durationMin,
            description: s.description?.trim() || "",
          })),
        },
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
        services: true,
      },
    });

    revalidatePath("/");
    revalidatePath("/admin");
    revalidatePath("/admin/barbers");

    return NextResponse.json({ barber }, { status: 201 });
  } catch (err) {
    console.error("POST /api/barbers error:", err);
    return NextResponse.json({ error: "Failed to create barber." }, { status: 500 });
  }
}
