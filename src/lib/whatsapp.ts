import { prisma } from "./prisma";
import { formatINR, formatTime12h, formatDisplayDate } from "./format";

export interface BookingAlertPayload {
  bookingId?: string;
  bookingCode: string;
  shopName: string;
  ownerWhatsapp: string;
  notifyOwnerCopy?: boolean;
  barberName: string;
  barberPhone?: string;
  customerName: string;
  customerPhone: string;
  services: { name: string; price: number }[];
  appointmentDate: string;
  appointmentTime: string;
  totalAmount: number;
  paidAmount: number;
  paymentStatus: string;
  paymentMode: string;
}

export function sanitizePhoneDigits(phone?: string | null): string {
  if (!phone) return "";
  const digits = phone.replace(/[^\d]/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildBookingWhatsAppMessage(
  p: BookingAlertPayload,
  recipientRole: "OWNER" | "BARBER"
): string {
  const balance = Math.max(0, p.totalAmount - p.paidAmount);
  const serviceList = p.services
    .map((s) => `${s.name} (${formatINR(s.price)})`)
    .join(", ");
  const paymentBadge =
    p.paymentStatus === "FULL_PAID"
      ? "Full Paid"
      : p.paymentStatus === "PARTIAL_PAID"
      ? "Partial Paid"
      : "Pay at Shop";

  const heading =
    recipientRole === "BARBER"
      ? `✂️ *New Booking for ${p.barberName} — ${p.shopName}*`
      : `✂️ *New Booking Alert — ${p.shopName}*`;

  return [
    heading,
    ``,
    `👤 *Customer:* ${p.customerName} (${p.customerPhone})`,
    `💈 *Barber:* ${p.barberName}`,
    `📋 *Services:* ${serviceList}`,
    `📅 *Date:* ${formatDisplayDate(p.appointmentDate)}`,
    `⏰ *Time:* ${formatTime12h(p.appointmentTime)}`,
    `💰 *Paid:* ${formatINR(p.paidAmount)} / ${formatINR(p.totalAmount)} (${paymentBadge} · ${p.paymentMode})`,
    balance > 0 ? `🧾 *Balance Due:* ${formatINR(balance)}` : `✅ *Fully Paid*`,
    `🔖 *Ticket:* ${p.bookingCode}`,
  ].join("\n");
}

export function buildWaMeLink(phone: string, message: string): string {
  const digits = sanitizePhoneDigits(phone);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

async function sendSingleWhatsAppAlert(params: {
  bookingId?: string;
  recipientPhone: string;
  recipientName: string;
  recipientRole: "OWNER" | "BARBER";
  message: string;
}) {
  const waMeUrl = buildWaMeLink(params.recipientPhone, params.message);
  const cleanRecipient = sanitizePhoneDigits(params.recipientPhone);

  const metaPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const metaToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const twilioFrom =
    process.env.TWILIO_WHATSAPP_FROM?.trim() || "whatsapp:+14155238886";

  let provider: "META_CLOUD" | "TWILIO" | "DEMO_LOG" = "DEMO_LOG";
  let status: "SENT" | "SIMULATED" | "FAILED" = "SIMULATED";
  let errorMessage = "";

  // 1. Meta WhatsApp Business Cloud API
  if (metaPhoneId && metaToken) {
    provider = "META_CLOUD";
    try {
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${metaPhoneId}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${metaToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: cleanRecipient,
            type: "text",
            text: { body: params.message },
          }),
        }
      );

      if (res.ok) {
        status = "SENT";
      } else {
        const errBody = await res.text();
        status = "FAILED";
        errorMessage = `Meta Cloud API (${res.status}): ${errBody.slice(0, 260)}`;
      }
    } catch (err) {
      status = "FAILED";
      errorMessage = err instanceof Error ? err.message : "Network error";
    }
  }
  // 2. Twilio WhatsApp API
  else if (twilioSid && twilioToken) {
    provider = "TWILIO";
    try {
      const formBody = new URLSearchParams({
        From: twilioFrom,
        To: `whatsapp:+${cleanRecipient}`,
        Body: params.message,
      });
      const auth = Buffer.from(`${twilioSid}:${twilioToken}`).toString("base64");
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${auth}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: formBody.toString(),
        }
      );

      if (res.ok) {
        status = "SENT";
      } else {
        const errBody = await res.text();
        status = "FAILED";
        errorMessage = `Twilio WhatsApp (${res.status}): ${errBody.slice(0, 260)}`;
      }
    } catch (err) {
      status = "FAILED";
      errorMessage = err instanceof Error ? err.message : "Network error";
    }
  }

  return prisma.whatsAppNotification.create({
    data: {
      bookingId: params.bookingId ?? null,
      recipientPhone: params.recipientPhone,
      recipientName: params.recipientName,
      recipientRole: params.recipientRole,
      message: params.message,
      provider,
      status,
      waMeUrl,
      errorMessage,
    },
  });
}

/**
 * Smart WhatsApp routing:
 * - Solo owner-barber (or barber has no separate phone / same phone as owner):
 *   Triggers directly to the Owner's WhatsApp number.
 * - Team member barber (barber has their own phone different from owner):
 *   Triggers directly to that assigned barber's WhatsApp number.
 *   Optionally also notifies the Owner if `notifyOwnerCopy` is enabled.
 */
export async function dispatchBookingWhatsAppNotifications(
  payload: BookingAlertPayload
) {
  const ownerDigits = sanitizePhoneDigits(payload.ownerWhatsapp);
  const barberDigits = sanitizePhoneDigits(payload.barberPhone);
  const hasSeparateBarberPhone =
    barberDigits.length >= 10 && barberDigits !== ownerDigits;

  const logs = [];

  if (hasSeparateBarberPhone && payload.barberPhone) {
    // 1. Trigger alert directly to the assigned barber's WhatsApp
    const barberMsg = buildBookingWhatsAppMessage(payload, "BARBER");
    const barberLog = await sendSingleWhatsAppAlert({
      bookingId: payload.bookingId,
      recipientPhone: payload.barberPhone.trim(),
      recipientName: payload.barberName,
      recipientRole: "BARBER",
      message: barberMsg,
    });
    logs.push(barberLog);

    // 2. Optionally CC the shop owner if enabled in Shop Settings
    if (payload.notifyOwnerCopy && ownerDigits.length >= 10) {
      const ownerMsg = buildBookingWhatsAppMessage(payload, "OWNER");
      const ownerLog = await sendSingleWhatsAppAlert({
        bookingId: payload.bookingId,
        recipientPhone: payload.ownerWhatsapp.trim(),
        recipientName: "Shop Owner",
        recipientRole: "OWNER",
        message: ownerMsg,
      });
      logs.push(ownerLog);
    }
  } else {
    // Solo owner-barber or barber uses owner's WhatsApp number
    const ownerMsg = buildBookingWhatsAppMessage(payload, "OWNER");
    const ownerLog = await sendSingleWhatsAppAlert({
      bookingId: payload.bookingId,
      recipientPhone: payload.ownerWhatsapp.trim(),
      recipientName: "Shop Owner",
      recipientRole: "OWNER",
      message: ownerMsg,
    });
    logs.push(ownerLog);
  }

  return {
    primaryNotification: logs[0],
    notifications: logs,
  };
}
