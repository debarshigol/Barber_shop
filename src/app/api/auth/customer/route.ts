import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  normalizePhoneKey,
  createCustomerToken,
  setCustomerSessionCookie,
  clearCustomerSessionCookie,
  getAuthenticatedCustomer,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

const customerLoginSchema = z.object({
  phone: z.string().min(8).max(20),
});

export async function GET() {
  const customer = await getAuthenticatedCustomer();
  if (!customer) {
    return NextResponse.json(
      { authenticated: false, customer: null },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }
  return NextResponse.json(
    { authenticated: true, customer },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = customerLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Enter a valid 10-digit mobile number." },
        { status: 400 }
      );
    }

    const phoneKey = normalizePhoneKey(parsed.data.phone);
    if (phoneKey.length < 10) {
      return NextResponse.json(
        { error: "Enter a valid 10-digit mobile number." },
        { status: 400 }
      );
    }

    // Look up latest booking name for convenience (if any)
    const latestBooking = await prisma.booking.findFirst({
      where: { customerPhone: { endsWith: phoneKey } },
      orderBy: { createdAt: "desc" },
      select: { customerName: true },
    });

    const token = await createCustomerToken({
      phone: phoneKey,
      name: latestBooking?.customerName,
    });
    await setCustomerSessionCookie(token);

    return NextResponse.json({
      authenticated: true,
      customer: {
        phone: phoneKey,
        name: latestBooking?.customerName || "",
      },
    });
  } catch (err) {
    console.error("Customer login error:", err);
    return NextResponse.json({ error: "Unable to sign in." }, { status: 500 });
  }
}

export async function DELETE() {
  await clearCustomerSessionCookie();
  return NextResponse.json({ ok: true });
}
