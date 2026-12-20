import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  createStaffToken,
  setStaffSessionCookie,
  clearStaffSessionCookie,
} from "@/lib/auth";

const staffLoginSchema = z.object({
  pin: z.string().min(4).max(12),
  barberName: z.string().max(80).optional().default("Barber Staff"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = staffLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter valid staff PIN." }, { status: 400 });
    }

    const settings = await prisma.shopSettings.findUnique({
      where: { id: "default" },
    });
    const expectedPin = settings?.staffPin || "1234";

    if (parsed.data.pin.trim() !== expectedPin) {
      return NextResponse.json({ error: "Incorrect staff PIN." }, { status: 401 });
    }

    const displayName = parsed.data.barberName.trim() || "Barber Staff";
    const token = await createStaffToken(displayName);
    await setStaffSessionCookie(token);

    return NextResponse.json({
      staff: { role: "BARBER", name: displayName },
    });
  } catch (err) {
    console.error("Staff login error:", err);
    return NextResponse.json({ error: "Sign in failed." }, { status: 500 });
  }
}

export async function DELETE() {
  await clearStaffSessionCookie();
  return NextResponse.json({ ok: true });
}
