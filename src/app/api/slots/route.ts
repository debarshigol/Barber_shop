import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  generateTimeSlots,
  isTimeBooked,
  isSlotInPast,
  parseBarberSlotSchedule,
  resolveScheduleTimes,
} from "@/lib/slots";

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

    const [barber, dailyOverride, settings, existing] = await Promise.all([
      prisma.barber.findUnique({
        where: { id: barberId },
        select: { id: true, isAvailable: true, defaultSlotsJson: true },
      }),
      prisma.barberDailySchedule.findUnique({
        where: { barberId_date: { barberId, date } },
      }),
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

    let allSlots: string[] = [];
    let isOff = false;
    let source: "DATE_OVERRIDE" | "BARBER_DEFAULT" | "SHOP_DEFAULT" = "SHOP_DEFAULT";

    // Priority 1: Barber's specific daily override for this date
    if (dailyOverride) {
      source = "DATE_OVERRIDE";
      if (dailyOverride.isOff) {
        isOff = true;
        allSlots = [];
      } else {
        const parsed = parseBarberSlotSchedule(dailyOverride.slotsJson);
        allSlots = parsed ? resolveScheduleTimes(parsed) : [];
      }
    }
    // Priority 2: Barber's own saved daily default schedule
    else {
      const barberDefault = parseBarberSlotSchedule(barber?.defaultSlotsJson);
      if (barberDefault) {
        source = "BARBER_DEFAULT";
        allSlots = resolveScheduleTimes(barberDefault);
      }
      // Priority 3: Shop default working hours & interval
      else {
        source = "SHOP_DEFAULT";
        allSlots = generateTimeSlots(openTime, closeTime, interval);
      }
    }

    const slots = allSlots.map((time) => {
      const isPast = isSlotInPast(date, time, tzOffsetMinutes);
      const isBooked = isTimeBooked(time, existing);
      return {
        time,
        isPast,
        isBooked,
        available: !isPast && !isBooked,
      };
    });

    return NextResponse.json(
      { slots, isOff, source, openTime, closeTime, interval },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err) {
    console.error("GET /api/slots error:", err);
    return NextResponse.json({ error: "Failed to fetch slots." }, { status: 500 });
  }
}
