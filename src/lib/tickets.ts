import type { BookingRecord } from "@/types";

const STORAGE_KEY = "bc_saved_tickets_v1";

export interface SavedPhoneTicket {
  id: string;
  bookingCode: string;
  qrToken: string;
  shopName: string;
  shopAddress: string;
  customerName: string;
  customerPhone: string;
  barberName: string;
  barberRole: string;
  barberPhoto: string;
  services: { name: string; price: number; durationMin: number }[];
  appointmentDate: string;
  appointmentTime: string;
  totalAmount: number;
  paidAmount: number;
  paymentStatus: string;
  paymentMode: string;
  status: string;
  waMeUrl?: string;
  savedAt: string;
}

export function buildQrPayload(bookingCode: string, qrToken: string): string {
  return `BC-TICKET|${bookingCode}|${qrToken}`;
}

export function saveTicketToPhone(
  booking: BookingRecord,
  shopName: string,
  shopAddress: string,
  waMeUrl?: string
): SavedPhoneTicket {
  const ticket: SavedPhoneTicket = {
    id: booking.id,
    bookingCode: booking.bookingCode,
    qrToken: booking.qrToken || booking.bookingCode,
    shopName,
    shopAddress,
    customerName: booking.customerName,
    customerPhone: booking.customerPhone,
    barberName: booking.barber.name,
    barberRole: booking.barber.role,
    barberPhoto: booking.barber.photoUrl,
    services: booking.services,
    appointmentDate: booking.appointmentDate,
    appointmentTime: booking.appointmentTime,
    totalAmount: booking.totalAmount,
    paidAmount: booking.paidAmount,
    paymentStatus: booking.paymentStatus,
    paymentMode: booking.paymentMode,
    status: booking.status,
    waMeUrl,
    savedAt: new Date().toISOString(),
  };

  if (typeof window !== "undefined") {
    try {
      const existing = loadSavedPhoneTickets();
      const filtered = existing.filter((t) => t.bookingCode !== ticket.bookingCode);
      localStorage.setItem(STORAGE_KEY, JSON.stringify([ticket, ...filtered].slice(0, 20)));
    } catch {
      // ignore storage quota errors
    }
  }

  return ticket;
}

export function loadSavedPhoneTickets(): SavedPhoneTicket[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
