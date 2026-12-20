import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedBarber } from "@/lib/auth";
import {
  buildShopDefaultSchedule,
  parseBarberSlotSchedule,
  resolveScheduleTimes,
  timeToMinutes,
} from "@/lib/slots";

export const dynamic = "force-dynamic";

const slotBlockSchema = z.object({
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  slotCount: z.coerce.number().int().min(1).max(48).optional().default(1),
});

const saveSlotsSchema = z.object({
  scope: z.enum(["DEFAULT", "DATE"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  isOff: z.boolean().optional().default(false),
  blocks: z.array(slotBlockSchema).default([]),
  customTimes: z.array(z.string().regex(/^\d{2}:\d{2}$/)).optional().default([]),
  disabledTimes: z.array(z.string().regex(/^\d{2}:\d{2}$/)).optional().default([]),
});

export async function GET(request: Request) {
  try {
    const authBarber = await getAuthenticatedBarber();
    if (!authBarber) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const date = searchParams.get("date");

    const [barber, settings, dailyOverride, upcomingOverrides] = await Promise.all([
      prisma.barber.findUnique({
        where: { id: authBarber.id },
        select: { id: true, name: true, defaultSlotsJson: true },
      }),
      prisma.shopSettings.findUnique({ where: { id: "default" } }),
      date
        ? prisma.barberDailySchedule.findUnique({
            where: { barberId_date: { barberId: authBarber.id, date } },
          })
        : Promise.resolve(null),
      prisma.barberDailySchedule.findMany({
        where: { barberId: authBarber.id },
        orderBy: { date: "asc" },
        take: 30,
        select: { date: true, isOff: true },
      }),
    ]);

    const shopDefault = buildShopDefaultSchedule(
      settings?.openTime || "09:00",
      settings?.closeTime || "21:00",
      settings?.slotMinutes || 30
    );

    const parsedDefault = parseBarberSlotSchedule(barber?.defaultSlotsJson);
    const defaultSchedule = parsedDefault || {
      blocks: [],
      customTimes: [],
      disabledTimes: [],
    };
    const parsedOverride = dailyOverride
      ? parseBarberSlotSchedule(dailyOverride.slotsJson)
      : null;

    return NextResponse.json(
      {
        hasCustomDefault: Boolean(parsedDefault),
        defaultSchedule,
        resolvedDefaultTimes: parsedDefault
          ? resolveScheduleTimes(parsedDefault)
          : resolveScheduleTimes(shopDefault),
        dateOverride: dailyOverride
          ? {
              date: dailyOverride.date,
              isOff: dailyOverride.isOff,
              schedule: parsedOverride || defaultSchedule,
              resolvedTimes: dailyOverride.isOff
                ? []
                : resolveScheduleTimes(parsedOverride || defaultSchedule),
            }
          : null,
        overrides: upcomingOverrides,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err) {
    console.error("GET /api/barber/slots error:", err);
    return NextResponse.json({ error: "Failed to load slots." }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const authBarber = await getAuthenticatedBarber();
    if (!authBarber) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = saveSlotsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid slot schedule.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Validate blocks have endTime > startTime
    for (const b of data.blocks) {
      if (timeToMinutes(b.endTime) <= timeToMinutes(b.startTime)) {
        return NextResponse.json(
          { error: `End time (${b.endTime}) must be after start time (${b.startTime}).` },
          { status: 400 }
        );
      }
    }

    const schedulePayload = {
      blocks: data.blocks,
      customTimes: data.customTimes,
      disabledTimes: data.disabledTimes,
    };
    const resolvedTimes = data.isOff ? [] : resolveScheduleTimes(schedulePayload);

    if (data.scope === "DEFAULT") {
      if (resolvedTimes.length === 0) {
        return NextResponse.json(
          { error: "Add at least one active time slot for your daily default." },
          { status: 400 }
        );
      }

      await prisma.barber.update({
        where: { id: authBarber.id },
        data: { defaultSlotsJson: JSON.stringify(schedulePayload) },
      });

      revalidatePath("/");
      return NextResponse.json({
        scope: "DEFAULT",
        schedule: schedulePayload,
        resolvedTimes,
      });
    }

    // Scope === "DATE"
    if (!data.date) {
      return NextResponse.json(
        { error: "Select a date to save a daily override." },
        { status: 400 }
      );
    }

    await prisma.barberDailySchedule.upsert({
      where: {
        barberId_date: { barberId: authBarber.id, date: data.date },
      },
      update: {
        isOff: data.isOff,
        slotsJson: JSON.stringify(schedulePayload),
      },
      create: {
        barberId: authBarber.id,
        date: data.date,
        isOff: data.isOff,
        slotsJson: JSON.stringify(schedulePayload),
      },
    });

    revalidatePath("/");
    return NextResponse.json({
      scope: "DATE",
      date: data.date,
      isOff: data.isOff,
      schedule: schedulePayload,
      resolvedTimes,
    });
  } catch (err) {
    console.error("PUT /api/barber/slots error:", err);
    return NextResponse.json({ error: "Failed to save slots." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const authBarber = await getAuthenticatedBarber();
    if (!authBarber) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const date = searchParams.get("date");
    if (!date) {
      return NextResponse.json({ error: "date is required." }, { status: 400 });
    }

    await prisma.barberDailySchedule.deleteMany({
      where: { barberId: authBarber.id, date },
    });

    revalidatePath("/");
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/barber/slots error:", err);
    return NextResponse.json({ error: "Failed to reset date." }, { status: 500 });
  }
}
