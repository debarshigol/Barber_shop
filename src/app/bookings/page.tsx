"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, ArrowLeft, Loader2, QrCode } from "lucide-react";
import type { BookingRecord } from "@/types";
import {
  loadSavedPhoneTickets,
  type SavedPhoneTicket,
} from "@/lib/tickets";
import { QrTicketCard } from "@/components/QrTicketCard";
import { CustomerBottomNav } from "@/components/CustomerBottomNav";

export default function CustomerBookingsPage() {
  const [savedTickets, setSavedTickets] = useState<SavedPhoneTicket[]>([]);
  const [phone, setPhone] = useState("");
  const [searchedTickets, setSearchedTickets] = useState<SavedPhoneTicket[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setSavedTickets(loadSavedPhoneTickets());
  }, []);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (phone.replace(/[^\d]/g, "").length < 7) {
      setError("Enter a valid mobile number.");
      return;
    }

    setLoading(true);
    try {
      const [bRes, sRes] = await Promise.all([
        fetch(`/api/bookings?phone=${encodeURIComponent(phone.trim())}`),
        fetch("/api/settings"),
      ]);
      const bData = await bRes.json();
      const sData = sRes.ok ? await sRes.json() : null;
      if (!bRes.ok) {
        setError(bData.error || "Lookup failed.");
        return;
      }

      const shopName = sData?.settings?.shopName || "Blade & Crown";
      const shopAddress = sData?.settings?.address || "14 Indiranagar 100ft Road, Bengaluru";

      const mapped: SavedPhoneTicket[] = (bData.bookings || []).map(
        (b: BookingRecord) => ({
          id: b.id,
          bookingCode: b.bookingCode,
          qrToken: b.qrToken || b.bookingCode,
          shopName,
          shopAddress,
          customerName: b.customerName,
          customerPhone: b.customerPhone,
          barberName: b.barber.name,
          barberRole: b.barber.role,
          barberPhoto: b.barber.photoUrl,
          services: b.services,
          appointmentDate: b.appointmentDate,
          appointmentTime: b.appointmentTime,
          totalAmount: b.totalAmount,
          paidAmount: b.paidAmount,
          paymentStatus: b.paymentStatus,
          paymentMode: b.paymentMode,
          status: b.status,
          waMeUrl: b.whatsappLogs?.[0]?.waMeUrl,
          savedAt: b.createdAt,
        })
      );

      setSearchedTickets(mapped);
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  const displayedTickets = searchedTickets ?? savedTickets;

  return (
    <div className="min-h-screen bg-[#F6F6F7] pb-28 md:pb-12">
      <div className="mx-auto max-w-3xl px-4 pt-5 sm:px-6">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#141416] shadow-sm"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <h1 className="text-lg font-bold text-[#141416]">My QR Tickets</h1>
          </div>
          <Link
            href="/"
            className="rounded-full bg-[#FF7426] px-4 py-2 text-xs font-bold text-white"
          >
            Book New
          </Link>
        </header>

        {/* Phone Lookup Bar */}
        <form onSubmit={handleLookup} className="mt-5 flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A8D93]" />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Find by mobile number"
              className="w-full rounded-full bg-white py-3 pl-10 pr-4 text-sm text-[#141416] placeholder:text-[#8A8D93] shadow-sm focus:outline-none focus:ring-2 focus:ring-[#FF7426]/30"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="rounded-full bg-[#141416] px-5 py-3 text-xs font-bold text-white disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Find"}
          </button>
        </form>
        {error && <p className="mt-2 px-2 text-xs text-rose-600">{error}</p>}

        {/* Tickets Grid */}
        <div className="mt-6">
          {searchedTickets !== null && (
            <div className="mb-3 flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-[#8A8D93]">
                Search Results ({searchedTickets.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  setSearchedTickets(null);
                  setPhone("");
                }}
                className="text-xs font-semibold text-[#FF7426]"
              >
                Show Saved
              </button>
            </div>
          )}

          {displayedTickets.length === 0 ? (
            <div className="rounded-[28px] bg-white p-10 text-center shadow-sm">
              <QrCode className="mx-auto h-10 w-10 text-[#C4C6CC]" />
              <p className="mt-3 text-sm font-bold text-[#141416]">
                No Tickets Yet
              </p>
              <Link
                href="/"
                className="mt-4 inline-block rounded-full bg-[#FF7426] px-6 py-2.5 text-xs font-bold text-white"
              >
                Book Appointment
              </Link>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              {displayedTickets.map((ticket) => (
                <QrTicketCard key={ticket.bookingCode} ticket={ticket} compact />
              ))}
            </div>
          )}
        </div>
      </div>

      <CustomerBottomNav />
    </div>
  );
}
