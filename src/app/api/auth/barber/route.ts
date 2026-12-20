import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  verifyPassword,
  createBarberToken,
  setBarberSessionCookie,
  clearBarberSessionCookie,
  getAuthenticatedBarber,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

const barberLoginSchema = z.object({
  email: z.string().min(3),
  password: z.string().min(4),
});

export async function GET() {
  const barber = await getAuthenticatedBarber();
  if (!barber) {
    return NextResponse.json(
      { authenticated: false, barber: null },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }
  return NextResponse.json(
    { authenticated: true, barber },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = barberLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Enter valid login email and password." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const barber = await prisma.barber.findFirst({
      where: {
        loginEmail: { equals: email, mode: "insensitive" },
      },
    });

    if (!barber || !barber.passwordHash) {
      return NextResponse.json(
        { error: "Invalid credentials." },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(parsed.data.password, barber.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid credentials." },
        { status: 401 }
      );
    }

    const token = await createBarberToken({
      barberId: barber.id,
      loginEmail: barber.loginEmail || email,
      name: barber.name,
    });
    await setBarberSessionCookie(token);

    return NextResponse.json({
      barber: {
        id: barber.id,
        name: barber.name,
        role: barber.role,
        photoUrl: barber.photoUrl,
        loginEmail: barber.loginEmail,
      },
    });
  } catch (err) {
    console.error("Barber login error:", err);
    return NextResponse.json({ error: "Sign in failed." }, { status: 500 });
  }
}

export async function DELETE() {
  await clearBarberSessionCookie();
  return NextResponse.json({ ok: true });
}
