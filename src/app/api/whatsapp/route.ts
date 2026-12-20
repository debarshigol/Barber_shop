import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedOwner } from "@/lib/auth";
import { dispatchBookingWhatsAppNotifications } from "@/lib/whatsapp";
import { getTodayISO } from "@/lib/format";

export async function GET() {
  try {
    const owner = await getAuthenticatedOwner();
    if (!owner) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [logs, settings, barbers] = await Promise.all([
      prisma.whatsAppNotification.findMany({
        include: {
          booking: {
            select: {
              bookingCode: true,
              customerName: true,
              appointmentDate: true,
              appointmentTime: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
      prisma.shopSettings.findUnique({ where: { id: "default" } }),
      prisma.barber.findMany({
        select: { id: true, name: true, phone: true },
        orderBy: { createdAt: "asc" },
      }),
    ]);

    const providerMode =
      process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_ACCESS_TOKEN
        ? "META_CLOUD"
        : process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN
        ? "TWILIO"
        : "HYBRID_DEMO";

    return NextResponse.json({
      logs,
      barbers,
      ownerWhatsapp: settings?.ownerWhatsapp || "+919876543210",
      providerMode,
    });
  } catch (err) {
    console.error("GET /api/whatsapp error:", err);
    return NextResponse.json(
      { error: "Failed to load WhatsApp logs." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const owner = await getAuthenticatedOwner();
    if (!owner) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let barberId = "";
    try {
      const body = await request.json();
      if (typeof body?.barberId === "string") barberId = body.barberId;
    } catch {
      // empty body is fine
    }

    const [settings, barber] = await Promise.all([
      prisma.shopSettings.findUnique({ where: { id: "default" } }),
      barberId
        ? prisma.barber.findUnique({ where: { id: barberId } })
        : Promise.resolve(null),
    ]);

    const { primaryNotification, notifications } =
      await dispatchBookingWhatsAppNotifications({
        bookingCode: "BC-TEST",
        shopName: settings?.shopName || "Blade & Crown",
        ownerWhatsapp: settings?.ownerWhatsapp || "+919876543210",
        notifyOwnerCopy: settings?.notifyOwnerCopy ?? false,
        barberName: barber?.name || owner.name,
        barberPhone: barber ? barber.phone : "",
        customerName: "Test Customer",
        customerPhone: "+919800000000",
        services: [{ name: "Signature Haircut", price: 450 }],
        appointmentDate: getTodayISO(),
        appointmentTime: "17:00",
        totalAmount: 450,
        paidAmount: 150,
        paymentStatus: "PARTIAL_PAID",
        paymentMode: "UPI",
      });

    return NextResponse.json(
      { log: primaryNotification, logs: notifications },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/whatsapp error:", err);
    return NextResponse.json(
      { error: "Failed to send test alert." },
      { status: 500 }
    );
  }
}
