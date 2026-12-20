import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateTimeSlots, getBookedSlotSet, isSlotInPast } from "@/lib/slots";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const barberId = searchParams.get("barberId");
    const date = searchParams.get("date");
    const tzParam = searchParams.get("tzOffset");
    const tzOffsetMinutes =
      tzParam !== null && !Number.isNaN(Number(tzParam))
        ? Number(tzParam)
        : -330;

    if (!barberId || !date) {
      return NextResponse.json(
        { error: "barberId and date are required." },
        { status: 400 }
      );
    }

    const [settings, existing] = await Promise.all([
      prisma.shopSettings.findUnique({ where: { id: "default" } }),
      prisma.booking.findMany({
        where: {
          barberId,
          appointmentDate: date,
          status: { not: "CANCELLED" },
        },
        select: {
          appointmentTime: true,
          durationMin: true,
          status: true,
        },
      }),
    ]);

    const openTime = settings?.openTime || "09:00";
    const closeTime = settings?.closeTime || "21:00";
    const interval = settings?.slotMinutes || 30;

    const allSlots = generateTimeSlots(openTime, closeTime, interval);
    const bookedSet = getBookedSlotSet(existing, interval);

    const slots = allSlots.map((time) => {
      const isPast = isSlotInPast(date, time, tzOffsetMinutes);
      const isBooked = bookedSet.has(time);
      return {
        time,
        isPast,
        isBooked,
        available: !isPast && !isBooked,
      };
    });

    return NextResponse.json(
      { slots, openTime, closeTime, interval },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err) {
    console.error("GET /api/slots error:", err);
    return NextResponse.json({ error: "Failed to fetch slots." }, { status: 500 });
  }
}
