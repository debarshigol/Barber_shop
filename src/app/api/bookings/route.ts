import { NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  getAuthenticatedOwner,
  getAuthenticatedCustomer,
  normalizePhoneKey,
  createCustomerToken,
  setCustomerSessionCookie,
} from "@/lib/auth";
import { generateBookingCode } from "@/lib/format";
import {
  generateTimeSlots,
  isTimeBooked,
  isSlotInPast,
  parseBarberSlotSchedule,
  resolveScheduleTimes,
} from "@/lib/slots";
import { dispatchBookingWhatsAppNotifications } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

const createBookingSchema = z.object({
  barberId: z.string().min(1),
  serviceIds: z.array(z.string().min(1)).min(1),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  appointmentTime: z.string().regex(/^\d{2}:\d{2}$/),
  customerName: z.string().min(2).max(100),
  customerPhone: z.string().min(8).max(20),
  customerEmail: z.string().email().optional().or(z.literal("")),
  paymentType: z.enum(["FULL", "PARTIAL", "PAY_AT_SHOP"]),
  paymentMode: z.enum(["UPI", "CARD", "CASH"]),
  customPaidAmount: z.coerce.number().int().min(0).optional(),
  notes: z.string().max(400).optional().default(""),
  razorpayPaymentId: z.string().optional().default(""),
  razorpayOrderId: z.string().optional().default(""),
  tzOffsetMinutes: z.coerce.number().int().min(-840).max(840).optional(),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const mine = searchParams.get("mine") === "true";

    // Strictly scoped customer bookings for the signed-in customer phone number (zero overlap)
    if (mine) {
      const customer = await getAuthenticatedCustomer();
      if (!customer) {
        return NextResponse.json({ error: "Sign in with your mobile number." }, { status: 401 });
      }

      const phoneKey = normalizePhoneKey(customer.phone);
      const [bookings, settings] = await Promise.all([
        prisma.booking.findMany({
          where: {
            customerPhone: { endsWith: phoneKey },
          },
          include: {
            barber: {
              select: { id: true, name: true, role: true, photoUrl: true },
            },
            transactions: { orderBy: { paidAt: "desc" } },
            whatsappLogs: { orderBy: { createdAt: "desc" }, take: 1 },
          },
          orderBy: [{ appointmentDate: "desc" }, { appointmentTime: "desc" }],
          take: 50,
        }),
        prisma.shopSettings.findUnique({ where: { id: "default" } }),
      ]);

      return NextResponse.json(
        {
          customerPhone: phoneKey,
          shopName: settings?.shopName || "Blade & Crown",
          shopAddress: settings?.address || "",
          bookings: bookings.map((b) => ({
            ...b,
            services: JSON.parse(b.servicesJson || "[]"),
          })),
        },
        { headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    // Owner Admin full list with filtering
    const owner = await getAuthenticatedOwner();
    if (!owner) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const status = searchParams.get("status");
    const paymentStatus = searchParams.get("paymentStatus");
    const paymentMode = searchParams.get("paymentMode");
    const barberId = searchParams.get("barberId");
    const search = searchParams.get("search")?.trim();
    const dateFrom = searchParams.get("dateFrom");
    const dateTo = searchParams.get("dateTo");

    const where: Record<string, unknown> = {};
    if (status && status !== "ALL") where.status = status;
    if (paymentStatus && paymentStatus !== "ALL") where.paymentStatus = paymentStatus;
    if (paymentMode && paymentMode !== "ALL") where.paymentMode = paymentMode;
    if (barberId && barberId !== "ALL") where.barberId = barberId;
    if (dateFrom || dateTo) {
      where.appointmentDate = {
        ...(dateFrom ? { gte: dateFrom } : {}),
        ...(dateTo ? { lte: dateTo } : {}),
      };
    }
    if (search) {
      where.OR = [
        { customerName: { contains: search, mode: "insensitive" } },
        { customerPhone: { contains: search, mode: "insensitive" } },
        { bookingCode: { contains: search, mode: "insensitive" } },
      ];
    }

    const bookings = await prisma.booking.findMany({
      where,
      include: {
        barber: {
          select: { id: true, name: true, role: true, photoUrl: true },
        },
        transactions: { orderBy: { paidAt: "desc" } },
        whatsappLogs: { orderBy: { createdAt: "desc" }, take: 1 },
      },
      orderBy: [{ appointmentDate: "desc" }, { appointmentTime: "desc" }],
      take: 200,
    });

    return NextResponse.json({
      bookings: bookings.map((b) => ({
        ...b,
        services: JSON.parse(b.servicesJson || "[]"),
      })),
    });
  } catch (err) {
    console.error("GET /api/bookings error:", err);
    return NextResponse.json({ error: "Failed to load bookings." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please check your booking details.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // 1. Validate barber, schedule override, & selected services
    const [barber, dailyOverride, settings, existingDayBookings] = await Promise.all([
      prisma.barber.findUnique({
        where: { id: data.barberId },
        include: { services: true },
      }),
      prisma.barberDailySchedule.findUnique({
        where: {
          barberId_date: {
            barberId: data.barberId,
            date: data.appointmentDate,
          },
        },
      }),
      prisma.shopSettings.findUnique({ where: { id: "default" } }),
      prisma.booking.findMany({
        where: {
          barberId: data.barberId,
          appointmentDate: data.appointmentDate,
          status: { not: "CANCELLED" },
        },
        select: { appointmentTime: true, durationMin: true, status: true },
      }),
    ]);

    if (!barber) {
      return NextResponse.json({ error: "Selected barber not found." }, { status: 404 });
    }
    if (!barber.isAvailable) {
      return NextResponse.json(
        { error: `${barber.name} is currently unavailable for bookings.` },
        { status: 400 }
      );
    }

    const selectedServices = barber.services.filter((s) =>
      data.serviceIds.includes(s.id)
    );
    if (selectedServices.length === 0) {
      return NextResponse.json(
        { error: "Please select at least one valid service." },
        { status: 400 }
      );
    }

    // 2. Reject past slots based on user's local system time
    if (
      isSlotInPast(
        data.appointmentDate,
        data.appointmentTime,
        data.tzOffsetMinutes ?? -330
      )
    ) {
      return NextResponse.json(
        { error: "This time slot has already passed. Please select a future slot." },
        { status: 400 }
      );
    }

    // 3. Validate against barber's configured schedule (date override -> barber default -> shop default)
    let validSlots: string[];
    if (dailyOverride) {
      if (dailyOverride.isOff) {
        return NextResponse.json(
          { error: `${barber.name} is off on this date.` },
          { status: 400 }
        );
      }
      const parsed = parseBarberSlotSchedule(dailyOverride.slotsJson);
      validSlots = parsed ? resolveScheduleTimes(parsed) : [];
    } else {
      const barberDefault = parseBarberSlotSchedule(barber.defaultSlotsJson);
      validSlots = barberDefault
        ? resolveScheduleTimes(barberDefault)
        : generateTimeSlots(
            settings?.openTime || "09:00",
            settings?.closeTime || "21:00",
            settings?.slotMinutes || 30
          );
    }

    if (!validSlots.includes(data.appointmentTime)) {
      return NextResponse.json(
        { error: "Selected slot is outside this barber's schedule." },
        { status: 400 }
      );
    }

    // 4. Check slot conflict
    if (isTimeBooked(data.appointmentTime, existingDayBookings)) {
      return NextResponse.json(
        { error: "That time slot was just booked. Please pick another time." },
        { status: 409 }
      );
    }

    // 3. Calculate pricing & payment
    const totalAmount = selectedServices.reduce((sum, s) => sum + s.price, 0);
    const durationMin = selectedServices.reduce((sum, s) => sum + s.durationMin, 0);
    const depositPct = settings?.partialDepositPercent || 30;
    const minDeposit = Math.max(50, Math.round((totalAmount * depositPct) / 100));

    let paidAmount = 0;
    let paymentStatus: "FULL_PAID" | "PARTIAL_PAID" | "UNPAID" = "UNPAID";

    if (data.paymentType === "FULL") {
      paidAmount = totalAmount;
      paymentStatus = "FULL_PAID";
    } else if (data.paymentType === "PARTIAL") {
      const requested = data.customPaidAmount ?? minDeposit;
      paidAmount = Math.min(totalAmount, Math.max(1, requested));
      paymentStatus = paidAmount >= totalAmount ? "FULL_PAID" : "PARTIAL_PAID";
    } else {
      paidAmount = 0;
      paymentStatus = "UNPAID";
    }

    const bookingCode = generateBookingCode();
    const qrToken = `BCQ-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
    const serviceSnapshot = selectedServices.map((s) => ({
      id: s.id,
      name: s.name,
      price: s.price,
      durationMin: s.durationMin,
    }));

    const paymentRef =
      data.razorpayPaymentId ||
      (paidAmount > 0 && data.paymentMode !== "CASH"
        ? `pay_rzp_${Date.now().toString(36)}`
        : paidAmount > 0
        ? `CASH-${bookingCode}`
        : "");

    const booking = await prisma.booking.create({
      data: {
        bookingCode,
        qrToken,
        barberId: barber.id,
        customerName: data.customerName.trim(),
        customerPhone: data.customerPhone.trim(),
        customerEmail: data.customerEmail?.trim() || "",
        servicesJson: JSON.stringify(serviceSnapshot),
        appointmentDate: data.appointmentDate,
        appointmentTime: data.appointmentTime,
        durationMin,
        status: "CONFIRMED",
        totalAmount,
        paidAmount,
        paymentType: data.paymentType,
        paymentStatus,
        paymentMode: data.paymentMode,
        razorpayOrderId: data.razorpayOrderId || `order_${bookingCode.toLowerCase()}`,
        razorpayPaymentId: paymentRef,
        notes: data.notes.trim(),
        transactions:
          paidAmount > 0
            ? {
                create: {
                  amount: paidAmount,
                  mode: data.paymentMode,
                  kind: paymentStatus === "FULL_PAID" ? "FULL" : "PARTIAL_DEPOSIT",
                  referenceId: paymentRef,
                },
              }
            : undefined,
      },
      include: {
        barber: {
          select: { id: true, name: true, role: true, photoUrl: true },
        },
        transactions: true,
      },
    });

    // 4. Smart WhatsApp routing: assigned barber's WhatsApp (or owner's if solo)
    const { primaryNotification, notifications } =
      await dispatchBookingWhatsAppNotifications({
        bookingId: booking.id,
        bookingCode: booking.bookingCode,
        shopName: settings?.shopName || "Blade & Crown",
        ownerWhatsapp: settings?.ownerWhatsapp || "+919876543210",
        notifyOwnerCopy: settings?.notifyOwnerCopy ?? false,
        barberName: barber.name,
        barberPhone: barber.phone,
        customerName: booking.customerName,
        customerPhone: booking.customerPhone,
        services: serviceSnapshot,
        appointmentDate: booking.appointmentDate,
        appointmentTime: booking.appointmentTime,
        totalAmount: booking.totalAmount,
        paidAmount: booking.paidAmount,
        paymentStatus: booking.paymentStatus,
        paymentMode: booking.paymentMode,
      });

    // 5. Automatically bind customer session cookie to this phone number so their tickets stay isolated
    const customerPhoneKey = normalizePhoneKey(booking.customerPhone);
    if (customerPhoneKey.length >= 10) {
      const customerToken = await createCustomerToken({
        phone: customerPhoneKey,
        name: booking.customerName,
      });
      await setCustomerSessionCookie(customerToken);
    }

    return NextResponse.json(
      {
        booking: {
          ...booking,
          services: serviceSnapshot,
        },
        whatsappNotification: primaryNotification,
        whatsappNotifications: notifications,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/bookings error:", err);
    return NextResponse.json(
      { error: "Unable to create booking. Please try again." },
      { status: 500 }
    );
  }
}
