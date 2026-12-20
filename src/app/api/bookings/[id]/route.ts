import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedOwner } from "@/lib/auth";

const updateBookingSchema = z.object({
  status: z.enum(["CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"]).optional(),
  collectPayment: z
    .object({
      amount: z.coerce.number().int().min(1),
      mode: z.enum(["UPI", "CARD", "CASH"]),
    })
    .optional(),
  notes: z.string().max(400).optional(),
});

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
    const parsed = updateBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid update payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const existing = await prisma.booking.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    const { status, collectPayment, notes } = parsed.data;

    let nextPaidAmount = existing.paidAmount;
    let nextPaymentStatus = existing.paymentStatus;
    let nextPaymentMode = existing.paymentMode;

    const updated = await prisma.$transaction(async (tx) => {
      if (collectPayment) {
        const remaining = Math.max(0, existing.totalAmount - existing.paidAmount);
        const appliedAmount = Math.min(remaining > 0 ? remaining : collectPayment.amount, collectPayment.amount);

        if (appliedAmount > 0) {
          await tx.paymentTransaction.create({
            data: {
              bookingId: id,
              amount: appliedAmount,
              mode: collectPayment.mode,
              kind: existing.paidAmount > 0 ? "BALANCE_SETTLEMENT" : "FULL",
              referenceId: `SET-${Date.now().toString(36).toUpperCase()}`,
            },
          });

          nextPaidAmount = existing.paidAmount + appliedAmount;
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
        where: { id },
        data: {
          ...(status ? { status } : {}),
          ...(notes !== undefined ? { notes } : {}),
          paidAmount: nextPaidAmount,
          paymentStatus: nextPaymentStatus,
          paymentMode: nextPaymentMode,
        },
        include: {
          barber: { select: { id: true, name: true, role: true, photoUrl: true } },
          transactions: { orderBy: { paidAt: "desc" } },
          whatsappLogs: { orderBy: { createdAt: "desc" }, take: 1 },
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
    console.error("PATCH /api/bookings/[id] error:", err);
    return NextResponse.json({ error: "Failed to update booking." }, { status: 500 });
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
    await prisma.booking.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/bookings/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete booking." }, { status: 500 });
  }
}
