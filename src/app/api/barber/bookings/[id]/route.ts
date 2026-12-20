import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedBarber } from "@/lib/auth";

const updateSchema = z.object({
  status: z.enum(["CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]).optional(),
  collectPayment: z
    .object({
      amount: z.coerce.number().int().min(1),
      mode: z.enum(["UPI", "CARD", "CASH"]),
    })
    .optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const barber = await getAuthenticatedBarber();
    if (!barber) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await prisma.booking.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }
    if (existing.barberId !== barber.id) {
      return NextResponse.json(
        { error: "Forbidden: not assigned to you." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update." }, { status: 400 });
    }

    const { status, collectPayment } = parsed.data;
    const now = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      let nextPaidAmount = existing.paidAmount;
      let nextPaymentStatus = existing.paymentStatus;
      let nextPaymentMode = existing.paymentMode;

      if (collectPayment) {
        const remaining = Math.max(0, existing.totalAmount - existing.paidAmount);
        const applied = Math.min(
          remaining > 0 ? remaining : collectPayment.amount,
          collectPayment.amount
        );
        if (applied > 0) {
          await tx.paymentTransaction.create({
            data: {
              bookingId: existing.id,
              amount: applied,
              mode: collectPayment.mode,
              kind: existing.paidAmount > 0 ? "BALANCE_SETTLEMENT" : "FULL",
              referenceId: `BRB-${Date.now().toString(36).toUpperCase()}`,
            },
          });
          nextPaidAmount = existing.paidAmount + applied;
          nextPaymentStatus =
            nextPaidAmount >= existing.totalAmount
              ? "FULL_PAID"
              : nextPaidAmount > 0
              ? "PARTIAL_PAID"
              : "UNPAID";
          nextPaymentMode = collectPayment.mode;
        }
      }

      return tx.booking.update({
        where: { id: existing.id },
        data: {
          ...(status ? { status } : {}),
          ...(status === "IN_PROGRESS"
            ? {
                checkedInAt: existing.checkedInAt || now,
                startedAt: existing.startedAt || now,
              }
            : {}),
          paidAmount: nextPaidAmount,
          paymentStatus: nextPaymentStatus,
          paymentMode: nextPaymentMode,
        },
        include: {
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
    console.error("PATCH /api/barber/bookings/[id] error:", err);
    return NextResponse.json({ error: "Update failed." }, { status: 500 });
  }
}
