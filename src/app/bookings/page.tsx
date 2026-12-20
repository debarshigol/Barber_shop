"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Phone,
  ArrowLeft,
  Loader2,
  QrCode,
  LogOut,
  Scissors,
} from "lucide-react";
import type { BookingRecord } from "@/types";
import type { SavedPhoneTicket } from "@/lib/tickets";
import { QrTicketCard } from "@/components/QrTicketCard";
import { CustomerBottomNav } from "@/components/CustomerBottomNav";

export default function CustomerBookingsPage() {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [signedInPhone, setSignedInPhone] = useState<string | null>(null);
  const [phoneInput, setPhoneInput] = useState("");
  const [tickets, setTickets] = useState<SavedPhoneTicket[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadMyTickets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/bookings?mine=true", { cache: "no-store" });
      if (res.status === 401) {
        setSignedInPhone(null);
        setTickets([]);
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setSignedInPhone(data.customerPhone || null);
        const mapped: SavedPhoneTicket[] = (data.bookings || []).map(
          (b: BookingRecord) => ({
            id: b.id,
            bookingCode: b.bookingCode,
            qrToken: b.qrToken || b.bookingCode,
            shopName: data.shopName || "Blade & Crown",
            shopAddress: data.shopAddress || "",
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
        setTickets(mapped);
      }
    } finally {
      setLoading(false);
      setCheckingAuth(false);
    }
  }, []);

  useEffect(() => {
    loadMyTickets();
  }, [loadMyTickets]);

  async function handlePhoneLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (phoneInput.replace(/[^\d]/g, "").length < 10) {
      setError("Enter a valid 10-digit mobile number.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/customer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phoneInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        return;
      }
      await loadMyTickets();
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/customer", { method: "DELETE" });
    setSignedInPhone(null);
    setTickets([]);
    setPhoneInput("");
  }

  return (
    <div className="min-h-screen bg-[#F6F6F7] pb-28 md:pb-12">
      <div className="mx-auto max-w-3xl px-4 pt-5 sm:px-6">
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#141416] shadow-sm"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div>
              <h1 className="text-lg font-bold text-[#141416]">My Tickets</h1>
              {signedInPhone && (
                <p className="text-xs font-medium text-[#8A8D93]">
                  +91 {signedInPhone}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {signedInPhone && (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-[#141416] shadow-sm"
              >
                <LogOut className="h-3.5 w-3.5 text-[#FF7426]" />
                Switch
              </button>
            )}
            <Link
              href="/"
              className="rounded-full bg-[#FF7426] px-4 py-2 text-xs font-bold text-white"
            >
              Book New
            </Link>
          </div>
        </header>

        {checkingAuth ? (
          <div className="flex items-center justify-center py-24 text-xs text-[#8A8D93]">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#FF7426]" />
            Loading...
          </div>
        ) : !signedInPhone ? (
          /* Phone-Only Customer Login */
          <div className="mx-auto mt-10 max-w-sm">
            <form
              onSubmit={handlePhoneLogin}
              className="soft-card rounded-[30px] p-6 space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#141416]">
                  <Scissors className="h-5 w-5 text-[#FF7426]" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#141416]">
                    Customer Login
                  </h2>
                  <p className="text-xs text-[#8A8D93]">Mobile number only</p>
                </div>
              </div>

              <div className="relative">
                <Phone className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A8D93]" />
                <input
                  type="tel"
                  required
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="Enter mobile number"
                  className="w-full rounded-2xl bg-[#F6F6F7] py-3.5 pl-11 pr-4 text-sm font-semibold text-[#141416] placeholder:font-normal placeholder:text-[#8A8D93] focus:outline-none focus:ring-2 focus:ring-[#FF7426]/30"
                />
              </div>

              {error && (
                <p className="rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-600">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center rounded-full bg-[#FF7426] py-3.5 text-sm font-bold text-white orange-glow hover:bg-[#EB6519] disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "View My Bookings"
                )}
              </button>
            </form>
          </div>
        ) : (
          /* Strictly Isolated Tickets for Signed-In Phone */
          <div className="mt-6">
            {tickets.length === 0 ? (
              <div className="soft-card rounded-[28px] p-10 text-center">
                <QrCode className="mx-auto h-10 w-10 text-[#C4C6CC]" />
                <p className="mt-3 text-sm font-bold text-[#141416]">
                  No Bookings Yet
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
                {tickets.map((ticket) => (
                  <QrTicketCard key={ticket.id} ticket={ticket} compact />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <CustomerBottomNav />
    </div>
  );
}
