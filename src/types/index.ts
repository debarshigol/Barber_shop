export interface BarberServiceItem {
  id: string;
  barberId?: string;
  name: string;
  price: number;
  durationMin: number;
  description: string;
}

export interface BarberProfile {
  id: string;
  name: string;
  role: string;
  specialty: string;
  experienceYrs: number;
  bio: string;
  photoUrl: string;
  basePrice: number;
  rating: number;
  isAvailable: boolean;
  phone: string;
  loginEmail?: string | null;
  services: BarberServiceItem[];
  _count?: {
    bookings: number;
  };
}

export interface ShopSettingsData {
  shopName: string;
  tagline: string;
  address: string;
  ownerWhatsapp?: string;
  notifyOwnerCopy?: boolean;
  staffPin?: string;
  openTime: string;
  closeTime: string;
  slotMinutes: number;
  partialDepositPercent: number;
  currency: string;
}

export interface PaymentTx {
  id: string;
  bookingId: string;
  amount: number;
  mode: "UPI" | "CARD" | "CASH" | string;
  kind: string;
  referenceId: string;
  paidAt: string;
}

export interface WhatsAppLogItem {
  id: string;
  bookingId?: string | null;
  recipientPhone: string;
  recipientName?: string;
  recipientRole?: "OWNER" | "BARBER" | string;
  message: string;
  provider: string;
  status: string;
  waMeUrl: string;
  errorMessage?: string;
  createdAt: string;
  booking?: {
    bookingCode: string;
    customerName: string;
    appointmentDate: string;
    appointmentTime: string;
  } | null;
}

export interface BookingRecord {
  id: string;
  bookingCode: string;
  qrToken: string;
  barberId: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  services: { id?: string; name: string; price: number; durationMin: number }[];
  appointmentDate: string;
  appointmentTime: string;
  durationMin: number;
  status: "CONFIRMED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED" | "NO_SHOW" | string;
  checkedInAt?: string | null;
  startedAt?: string | null;
  totalAmount: number;
  paidAmount: number;
  paymentType: "FULL" | "PARTIAL" | "PAY_AT_SHOP" | string;
  paymentStatus: "FULL_PAID" | "PARTIAL_PAID" | "UNPAID" | string;
  paymentMode: "UPI" | "CARD" | "CASH" | string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  notes?: string;
  createdAt: string;
  barber: {
    id: string;
    name: string;
    role: string;
    photoUrl: string;
  };
  transactions?: PaymentTx[];
  whatsappLogs?: WhatsAppLogItem[];
}
