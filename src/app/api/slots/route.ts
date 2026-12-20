import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateTimeSlots, getBookedSlotSet } from "@/lib/slots";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const barberId = searchParams.get("barberId");
    const date = searchParams.get("date");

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

    const slots = allSlots.map((time) => ({
      time,
      available: !bookedSet.has(time),
    }));

    return NextResponse.json({ slots, openTime, closeTime, interval });
  } catch (err) {
    console.error("GET /api/slots error:", err);
    return NextResponse.json({ error: "Failed to fetch slots." }, { status: 500 });
  }
}
