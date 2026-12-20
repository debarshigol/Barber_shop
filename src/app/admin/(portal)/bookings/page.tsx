"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Search,
  Calendar,
  Clock,
  CheckCircle2,
  XCircle,
  Wallet,
  MessageCircle,
  Loader2,
  X,
  Smartphone,
  CreditCard,
  Banknote,
  Scissors,
} from "lucide-react";
import type { BookingRecord } from "@/types";
import { formatINR, formatDisplayDate, formatTime12h } from "@/lib/format";

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [modeFilter, setModeFilter] = useState("ALL");

  const [settlingBooking, setSettlingBooking] = useState<BookingRecord | null>(null);
  const [settleAmount, setSettleAmount] = useState<number>(0);
  const [settleMode, setSettleMode] = useState<"UPI" | "CARD" | "CASH">("UPI");
  const [savingAction, setSavingAction] = useState<string | null>(null);

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (paymentFilter !== "ALL") params.set("paymentStatus", paymentFilter);
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (modeFilter !== "ALL") params.set("paymentMode", modeFilter);
      if (search.trim()) params.set("search", search.trim());

      const res = await fetch(`/api/bookings?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setBookings(data.bookings || []);
      }
    } finally {
      setLoading(false);
    }
  }, [paymentFilter, statusFilter, modeFilter, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchBookings();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchBookings]);

  async function updateBookingStatus(id: string, status: string) {
    setSavingAction(id);
    try {
      const res = await fetch(`/api/bookings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) await fetchBookings();
    } finally {
      setSavingAction(null);
    }
  }

  async function handleCollectBalance(e: React.FormEvent) {
    e.preventDefault();
    if (!settlingBooking || settleAmount <= 0) return;
    setSavingAction(settlingBooking.id);
    try {
      const res = await fetch(`/api/bookings/${settlingBooking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          collectPayment: { amount: settleAmount, mode: settleMode },
        }),
      });
      if (res.ok) {
        setSettlingBooking(null);
        await fetchBookings();
      }
    } finally {
      setSavingAction(null);
    }
  }

  const totalCollected = bookings
    .filter((b) => b.status !== "CANCELLED")
    .reduce((s, b) => s + b.paidAmount, 0);
  const totalPending = bookings
    .filter((b) => b.status !== "CANCELLED")
    .reduce((s, b) => s + Math.max(0, b.totalAmount - b.paidAmount), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-[#141416]">Bookings</h1>
        <div className="flex gap-2 text-xs">
          <span className="rounded-full bg-emerald-500/12 px-3.5 py-1.5 font-bold text-emerald-700">
            Paid {formatINR(totalCollected)}
          </span>
          <span className="rounded-full bg-[#FF7426]/12 px-3.5 py-1.5 font-bold text-[#FF7426]">
            Due {formatINR(totalPending)}
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A8D93]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, code"
            className="w-full rounded-full bg-white py-3 pl-10 pr-4 text-xs text-[#141416] placeholder:text-[#8A8D93] shadow-sm focus:outline-none focus:ring-2 focus:ring-[#FF7426]/30"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
            {[
              { id: "ALL", label: "All" },
              { id: "FULL_PAID", label: "Full Paid" },
              { id: "PARTIAL_PAID", label: "Partial" },
              { id: "UNPAID", label: "Unpaid" },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setPaymentFilter(f.id)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                  paymentFilter === f.id
                    ? "bg-[#FF7426] text-white"
                    : "bg-white text-[#6C6F75] shadow-xs"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[#141416] shadow-xs focus:outline-none"
          >
            <option value="ALL">All Status</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            className="rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[#141416] shadow-xs focus:outline-none"
          >
            <option value="ALL">All Modes</option>
            <option value="UPI">UPI</option>
            <option value="CARD">Card</option>
            <option value="CASH">Cash</option>
          </select>
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="flex items-center justify-center py-16 text-xs text-[#8A8D93]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#FF7426]" />
          Loading...
        </div>
      ) : bookings.length === 0 ? (
        <div className="soft-card rounded-3xl p-10 text-center text-xs text-[#8A8D93]">
          No bookings found.
        </div>
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => {
            const balance = Math.max(0, b.totalAmount - b.paidAmount);
            const waUrl = b.whatsappLogs?.[0]?.waMeUrl;
            return (
              <article
                key={b.id}
                className="soft-card rounded-[24px] p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="flex items-start gap-3">
                  <img
                    src={b.barber.photoUrl}
                    alt={b.barber.name}
                    className="h-12 w-12 shrink-0 rounded-2xl object-cover"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-[#FF7426]">
                        {b.bookingCode}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          b.status === "COMPLETED"
                            ? "bg-emerald-500/15 text-emerald-700"
                            : b.status === "IN_PROGRESS"
                            ? "bg-[#FF7426]/15 text-[#FF7426]"
                            : b.status === "CANCELLED"
                            ? "bg-rose-500/15 text-rose-600"
                            : "bg-black/6 text-[#141416]"
                        }`}
                      >
                        {b.status.replace("_", " ")}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          b.paymentStatus === "FULL_PAID"
                            ? "bg-emerald-500/15 text-emerald-700"
                            : b.paymentStatus === "PARTIAL_PAID"
                            ? "bg-amber-500/15 text-amber-700"
                            : "bg-rose-500/15 text-rose-600"
                        }`}
                      >
                        {b.paymentStatus.replace("_", " ")} · {b.paymentMode}
                      </span>
                    </div>

                    <h3 className="mt-1 text-sm font-bold text-[#141416]">
                      {b.customerName} ·{" "}
                      <span className="font-medium text-[#8A8D93]">
                        {b.customerPhone}
                      </span>
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#6C6F75]">
                      <span>{b.barber.name}</span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-[#FF7426]" />
                        {formatDisplayDate(b.appointmentDate)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3 text-[#FF7426]" />
                        {formatTime12h(b.appointmentTime)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-black/6 pt-3 lg:border-t-0 lg:pt-0">
                  <span className="mr-1 text-xs font-bold text-[#141416]">
                    {formatINR(b.paidAmount)}/{formatINR(b.totalAmount)}
                  </span>

                  {balance > 0 && b.status !== "CANCELLED" && (
                    <button
                      type="button"
                      onClick={() => {
                        setSettlingBooking(b);
                        setSettleAmount(balance);
                        setSettleMode("UPI");
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-[#FF7426] px-3 py-1.5 text-xs font-bold text-white"
                    >
                      <Wallet className="h-3.5 w-3.5" />
                      Collect {formatINR(balance)}
                    </button>
                  )}

                  {b.status === "CONFIRMED" && (
                    <button
                      type="button"
                      disabled={savingAction === b.id}
                      onClick={() => updateBookingStatus(b.id, "IN_PROGRESS")}
                      className="inline-flex items-center gap-1 rounded-full bg-[#141416] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                    >
                      <Scissors className="h-3.5 w-3.5 text-[#FF7426]" />
                      Start
                    </button>
                  )}

                  {(b.status === "CONFIRMED" || b.status === "IN_PROGRESS") && (
                    <button
                      type="button"
                      disabled={savingAction === b.id}
                      onClick={() => updateBookingStatus(b.id, "COMPLETED")}
                      className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-700 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Done
                    </button>
                  )}

                  {b.status === "CONFIRMED" && (
                    <button
                      type="button"
                      disabled={savingAction === b.id}
                      onClick={() => updateBookingStatus(b.id, "CANCELLED")}
                      className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-600 disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                    </button>
                  )}

                  {waUrl && (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#25D366]/15 text-[#199E49]"
                    >
                      <MessageCircle className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Settle Balance Modal */}
      {settlingBooking && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4">
          <form
            onSubmit={handleCollectBalance}
            className="w-full max-w-sm rounded-t-[28px] bg-white p-6 shadow-2xl sm:rounded-[28px] space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#141416]">
                Collect Balance · {settlingBooking.bookingCode}
              </h3>
              <button
                type="button"
                onClick={() => setSettlingBooking(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F6F6F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <input
              type="number"
              min={1}
              max={Math.max(1, settlingBooking.totalAmount - settlingBooking.paidAmount)}
              required
              value={settleAmount}
              onChange={(e) => setSettleAmount(Number(e.target.value))}
              className="w-full rounded-2xl bg-[#F6F6F7] px-4 py-3 text-base font-bold text-[#141416] focus:outline-none"
            />

            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "UPI" as const, label: "UPI", icon: Smartphone },
                { id: "CARD" as const, label: "Card", icon: CreditCard },
                { id: "CASH" as const, label: "Cash", icon: Banknote },
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSettleMode(m.id)}
                    className={`flex items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-bold ${
                      settleMode === m.id
                        ? "bg-[#141416] text-white"
                        : "bg-[#F6F6F7] text-[#5A5D64]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {m.label}
                  </button>
                );
              })}
            </div>

            <button
              type="submit"
              disabled={savingAction === settlingBooking.id}
              className="w-full rounded-full bg-[#FF7426] py-3.5 text-sm font-bold text-white orange-glow"
            >
              Record {formatINR(settleAmount)} ({settleMode})
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
