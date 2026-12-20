import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedScanner } from "@/lib/auth";

const verifySchema = z.object({
  qrData: z.string().min(3),
});

const actionSchema = z.object({
  bookingId: z.string().min(1),
  action: z.enum(["START_HAIRCUT", "COMPLETE"]),
  collectPayment: z
    .object({
      amount: z.coerce.number().int().min(1),
      mode: z.enum(["UPI", "CARD", "CASH"]),
    })
    .optional(),
});

function parseQrInput(raw: string): { bookingCode?: string; qrToken?: string } {
  const cleaned = raw.trim();
  // Standard payload format: BC-TICKET|<bookingCode>|<qrToken>
  if (cleaned.startsWith("BC-TICKET|")) {
    const parts = cleaned.split("|");
    return {
      bookingCode: parts[1]?.trim() || undefined,
      qrToken: parts[2]?.trim() || undefined,
    };
  }
  // JSON fallback
  if (cleaned.startsWith("{")) {
    try {
      const obj = JSON.parse(cleaned);
      return {
        bookingCode: obj.bookingCode || obj.code,
        qrToken: obj.qrToken || obj.token,
      };
    } catch {
      // ignore
    }
  }
  if (cleaned.toUpperCase().startsWith("BC-")) {
    return { bookingCode: cleaned.toUpperCase() };
  }
  return { qrToken: cleaned };
}

export async function POST(request: Request) {
  try {
    const scanner = await getAuthenticatedScanner();
    if (!scanner) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid QR code." }, { status: 400 });
    }

    const { bookingCode, qrToken } = parseQrInput(parsed.data.qrData);
    if (!bookingCode && !qrToken) {
      return NextResponse.json({ error: "Unrecognized QR ticket." }, { status: 400 });
    }

    const booking = await prisma.booking.findFirst({
      where: qrToken
        ? { OR: [{ qrToken }, ...(bookingCode ? [{ bookingCode }] : [])] }
        : { bookingCode },
      include: {
        barber: {
          select: { id: true, name: true, role: true, photoUrl: true },
        },
        transactions: { orderBy: { paidAt: "desc" } },
      },
    });

    if (!booking) {
      return NextResponse.json(
        { error: "Ticket not found. Invalid QR code." },
        { status: 404 }
      );
    }

    const settings = await prisma.shopSettings.findUnique({
      where: { id: "default" },
    });

    return NextResponse.json({
      verified: booking.status !== "CANCELLED",
      verifiedBy: scanner.name,
      shopName: settings?.shopName || "Blade & Crown",
      booking: {
        ...booking,
        services: JSON.parse(booking.servicesJson || "[]"),
      },
    });
  } catch (err) {
    console.error("POST /api/bookings/verify error:", err);
    return NextResponse.json({ error: "Verification failed." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const scanner = await getAuthenticatedScanner();
    if (!scanner) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid action." }, { status: 400 });
    }

    const existing = await prisma.booking.findUnique({
      where: { id: parsed.data.bookingId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }
    if (existing.status === "CANCELLED") {
      return NextResponse.json(
        { error: "Cancelled bookings cannot be started." },
        { status: 400 }
      );
    }

    const now = new Date();
    const nextStatus =
      parsed.data.action === "START_HAIRCUT" ? "IN_PROGRESS" : "COMPLETED";

    const updated = await prisma.$transaction(async (tx) => {
      let nextPaidAmount = existing.paidAmount;
      let nextPaymentStatus = existing.paymentStatus;
      let nextPaymentMode = existing.paymentMode;

      if (parsed.data.collectPayment) {
        const remaining = Math.max(0, existing.totalAmount - existing.paidAmount);
        const applied = Math.min(
          remaining > 0 ? remaining : parsed.data.collectPayment.amount,
          parsed.data.collectPayment.amount
        );
        if (applied > 0) {
          await tx.paymentTransaction.create({
            data: {
              bookingId: existing.id,
              amount: applied,
              mode: parsed.data.collectPayment.mode,
              kind: existing.paidAmount > 0 ? "BALANCE_SETTLEMENT" : "FULL",
              referenceId: `QRSET-${Date.now().toString(36).toUpperCase()}`,
            },
          });
          nextPaidAmount = existing.paidAmount + applied;
          nextPaymentStatus =
            nextPaidAmount >= existing.totalAmount
              ? "FULL_PAID"
              : nextPaidAmount > 0
              ? "PARTIAL_PAID"
              : "UNPAID";
          nextPaymentMode = parsed.data.collectPayment.mode;
        }
      }

      return tx.booking.update({
        where: { id: existing.id },
        data: {
          status: nextStatus,
          checkedInAt: existing.checkedInAt || now,
          startedAt:
            parsed.data.action === "START_HAIRCUT"
              ? existing.startedAt || now
              : existing.startedAt,
          paidAmount: nextPaidAmount,
          paymentStatus: nextPaymentStatus,
          paymentMode: nextPaymentMode,
        },
        include: {
          barber: {
            select: { id: true, name: true, role: true, photoUrl: true },
          },
          transactions: { orderBy: { paidAt: "desc" } },
        },
      });
    });

    return NextResponse.json({
      booking: {
        ...updated,
        services: JSON.parse(updated.servicesJson || "[]"),
      },
    });
  } catch (err) {
    console.error("PATCH /api/bookings/verify error:", err);
    return NextResponse.json({ error: "Could not update status." }, { status: 500 });
  }
}
