"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  Heart,
  Star,
  Calendar,
  Check,
  Smartphone,
  CreditCard,
  Banknote,
  ShieldCheck,
  Loader2,
  X,
} from "lucide-react";
import type { BarberProfile, ShopSettingsData } from "@/types";
import {
  formatINR,
  formatTime12h,
  formatDisplayDate,
  getTodayISO,
  getUpcomingDates,
} from "@/lib/format";
import { timeToMinutes } from "@/lib/slots";
import type { SavedPhoneTicket } from "@/lib/tickets";
import { QrTicketCard } from "./QrTicketCard";

interface BookingSheetProps {
  barber: BarberProfile;
  settings: ShopSettingsData;
  onClose: () => void;
}

interface SlotItem {
  time: string;
  endTime?: string;
  available: boolean;
  isPast?: boolean;
  isBooked?: boolean;
}

export function BookingSheet({ barber, settings, onClose }: BookingSheetProps) {
  const dates = useMemo(() => getUpcomingDates(14), []);
  const [view, setView] = useState<"schedule" | "checkout" | "ticket">("schedule");
  const [activeTab, setActiveTab] = useState<"booking" | "services" | "about">("booking");
  const [liked, setLiked] = useState(false);

  // Schedule state
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>(() =>
    barber.services[0] ? [barber.services[0].id] : []
  );
  const [selectedDate, setSelectedDate] = useState<string>(dates[0].iso);
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [clockTick, setClockTick] = useState<number>(() => Date.now());

  // Keep local system time fresh every 30s so elapsed slots gray out in real time
  useEffect(() => {
    const id = window.setInterval(() => setClockTick(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const computedSlots = useMemo(() => {
    const now = new Date(clockTick);
    const today = getTodayISO();
    const nowMins = now.getHours() * 60 + now.getMinutes();

    return slots.map((slot) => {
      const passedLocally =
        selectedDate < today ||
        (selectedDate === today && timeToMinutes(slot.time) <= nowMins);
      const isPast = Boolean(slot.isPast) || passedLocally;
      const available = slot.available && !isPast;
      return { ...slot, isPast, available };
    });
  }, [slots, selectedDate, clockTick]);

  // If the currently selected time becomes past/unavailable, clear or switch to next valid slot
  useEffect(() => {
    if (!selectedTime) return;
    const match = computedSlots.find((s) => s.time === selectedTime);
    if (match && !match.available) {
      const nextOpen = computedSlots.find((s) => s.available);
      setSelectedTime(nextOpen ? nextOpen.time : "");
    }
  }, [computedSlots, selectedTime]);

  // Checkout state
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [paymentType, setPaymentType] = useState<"FULL" | "PARTIAL" | "PAY_AT_SHOP">("FULL");
  const [paymentMode, setPaymentMode] = useState<"UPI" | "CARD" | "CASH">("UPI");
  const [customPartialAmount, setCustomPartialAmount] = useState<number>(0);

  const [submitting, setSubmitting] = useState(false);
  const [razorpayModalOpen, setRazorpayModalOpen] = useState(false);
  const [error, setError] = useState("");

  // Confirmed QR Ticket
  const [savedTicket, setSavedTicket] = useState<SavedPhoneTicket | null>(null);

  const selectedServices = useMemo(
    () => barber.services.filter((s) => selectedServiceIds.includes(s.id)),
    [barber.services, selectedServiceIds]
  );

  const totalAmount = useMemo(
    () => selectedServices.reduce((sum, s) => sum + s.price, 0),
    [selectedServices]
  );

  const defaultDeposit = useMemo(() => {
    const pct = settings.partialDepositPercent || 30;
    return Math.min(totalAmount, Math.max(50, Math.round((totalAmount * pct) / 100)));
  }, [totalAmount, settings.partialDepositPercent]);

  // Auto-fill phone/name if customer is already logged in with their phone number
  useEffect(() => {
    let active = true;
    fetch("/api/auth/customer", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.customer) return;
        if (data.customer.phone) setCustomerPhone(data.customer.phone);
        if (data.customer.name) setCustomerName(data.customer.name);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setCustomPartialAmount(defaultDeposit);
  }, [defaultDeposit]);

  const payableNow = useMemo(() => {
    if (paymentType === "FULL") return totalAmount;
    if (paymentType === "PARTIAL") {
      return Math.min(totalAmount, Math.max(50, customPartialAmount || defaultDeposit));
    }
    return 0;
  }, [paymentType, totalAmount, customPartialAmount, defaultDeposit]);

  const balanceAtShop = Math.max(0, totalAmount - payableNow);

  const currentMonthLabel = useMemo(() => {
    const [y, m, d] = selectedDate.split("-").map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    return dt.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  }, [selectedDate]);

  useEffect(() => {
    let cancelled = false;
    async function loadSlots() {
      setLoadingSlots(true);
      setSelectedTime("");
      try {
        const tzOffset = new Date().getTimezoneOffset();
        const res = await fetch(
          `/api/slots?barberId=${encodeURIComponent(barber.id)}&date=${encodeURIComponent(selectedDate)}&tzOffset=${tzOffset}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!cancelled && Array.isArray(data.slots)) {
          setSlots(data.slots);
          const now = new Date();
          const today = getTodayISO();
          const nowMins = now.getHours() * 60 + now.getMinutes();
          const firstOpen = data.slots.find((s: SlotItem) => {
            const isPast =
              Boolean(s.isPast) ||
              selectedDate < today ||
              (selectedDate === today && timeToMinutes(s.time) <= nowMins);
            return s.available && !isPast;
          });
          if (firstOpen) setSelectedTime(firstOpen.time);
        }
      } catch {
        if (!cancelled) setSlots([]);
      } finally {
        if (!cancelled) setLoadingSlots(false);
      }
    }
    loadSlots();
    return () => {
      cancelled = true;
    };
  }, [barber.id, selectedDate]);

  function toggleService(id: string) {
    setSelectedServiceIds((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((item) => item !== id)
          : prev
        : [...prev, id]
    );
  }

  async function finalizeBooking(simulatedRzpPaymentId = "") {
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          barberId: barber.id,
          serviceIds: selectedServiceIds,
          appointmentDate: selectedDate,
          appointmentTime: selectedTime,
          customerName,
          customerPhone,
          paymentType,
          paymentMode: paymentType === "PAY_AT_SHOP" ? "CASH" : paymentMode,
          customPaidAmount: paymentType === "PARTIAL" ? payableNow : undefined,
          razorpayPaymentId: simulatedRzpPaymentId,
          tzOffsetMinutes: new Date().getTimezoneOffset(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not complete booking.");
        setRazorpayModalOpen(false);
        return;
      }

      const b = data.booking;
      const ticket: SavedPhoneTicket = {
        id: b.id,
        bookingCode: b.bookingCode,
        qrToken: b.qrToken || b.bookingCode,
        shopName: settings.shopName,
        shopAddress: settings.address,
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
        waMeUrl: data.whatsappNotification?.waMeUrl,
        savedAt: b.createdAt,
      };
      setSavedTicket(ticket);
      setRazorpayModalOpen(false);
      setView("ticket");
    } catch {
      setError("Network error. Please try again.");
      setRazorpayModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  }

  function handlePayClick() {
    setError("");
    if (customerName.trim().length < 2) {
      setError("Enter your name.");
      return;
    }
    if (customerPhone.replace(/[^\d]/g, "").length < 10) {
      setError("Enter a valid 10-digit mobile number.");
      return;
    }
    if (payableNow > 0 && paymentMode !== "CASH") {
      setRazorpayModalOpen(true);
      return;
    }
    finalizeBooking();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center sm:p-4">
      <div className="relative flex max-h-[96vh] w-full max-w-md flex-col overflow-hidden rounded-t-[32px] bg-[#F6F6F7] shadow-2xl sm:rounded-[32px]">
        {/* VIEW 1: SCHEDULE (Matches Reference Screen 3) */}
        {view === "schedule" && (
          <>
            <div className="flex-1 overflow-y-auto bg-white">
              {/* Top Photo Banner */}
              <div className="relative h-60 w-full bg-[#ECECEE]">
                <img
                  src={barber.photoUrl}
                  alt={barber.name}
                  className="h-full w-full object-cover object-top"
                />
                <div className="absolute left-4 right-4 top-4 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#141416] shadow-md"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLiked((v) => !v)}
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-md"
                  >
                    <Heart
                      className={`h-5 w-5 ${
                        liked
                          ? "fill-rose-500 text-rose-500"
                          : "text-[#141416]"
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Overlapping Rounded Sheet */}
              <div className="relative -mt-7 rounded-t-[30px] bg-white px-5 pt-6 pb-6">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-bold text-[#141416]">
                      {barber.name}
                    </h2>
                    <p className="mt-1 flex items-center gap-1.5 text-xs">
                      <Star className="h-3.5 w-3.5 fill-[#FFB800] text-[#FFB800]" />
                      <span className="font-semibold text-[#141416]">
                        {barber.rating.toFixed(1)}
                      </span>
                      <span className="font-medium text-[#FF7426]">
                        {barber.role}
                      </span>
                    </p>
                  </div>
                  <span className="rounded-full bg-[#F6F6F7] px-3 py-1.5 text-sm font-bold text-[#141416]">
                    {formatINR(totalAmount)}
                  </span>
                </div>

                {/* Pill Tabs */}
                <div className="mt-5 grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "booking", label: "Booking" },
                      { id: "services", label: "Services" },
                      { id: "about", label: "About" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`rounded-full py-2.5 text-xs font-semibold transition-all ${
                        activeTab === tab.id
                          ? "bg-[#FF7426] text-white orange-glow"
                          : "bg-[#F6F6F7] text-[#6C6F75]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* Tab: Booking */}
                {activeTab === "booking" && (
                  <div className="mt-5 space-y-5">
                    {/* Compact Service Pills */}
                    <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
                      {barber.services.map((svc) => {
                        const selected = selectedServiceIds.includes(svc.id);
                        return (
                          <button
                            key={svc.id}
                            type="button"
                            onClick={() => toggleService(svc.id)}
                            className={`shrink-0 rounded-full border px-3.5 py-2 text-xs font-semibold transition-all ${
                              selected
                                ? "border-[#FF7426] bg-[#FF7426]/10 text-[#FF7426]"
                                : "border-black/8 bg-[#F6F6F7] text-[#5A5D64]"
                            }`}
                          >
                            {svc.name} · {formatINR(svc.price)}
                          </button>
                        );
                      })}
                    </div>

                    {/* Date Picker (Exact Vertical Capsule Style) */}
                    <div>
                      <h3 className="text-sm font-bold text-[#141416]">
                        {currentMonthLabel}
                      </h3>
                      <div className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto pb-1">
                        {dates.map((d) => {
                          const active = selectedDate === d.iso;
                          return (
                            <button
                              key={d.iso}
                              type="button"
                              onClick={() => setSelectedDate(d.iso)}
                              className={`flex min-w-[52px] flex-col items-center rounded-full py-2 px-1.5 transition-all ${
                                active
                                  ? "bg-[#FF7426] text-white orange-glow"
                                  : "bg-[#F6F6F7] text-[#8A8D93]"
                              }`}
                            >
                              <span
                                className={`text-[11px] font-medium ${
                                  active ? "text-white" : "text-[#8A8D93]"
                                }`}
                              >
                                {d.weekday.slice(0, 3)}
                              </span>
                              <span
                                className={`mt-1.5 flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold ${
                                  active
                                    ? "bg-white text-[#141416]"
                                    : "text-[#141416]"
                                }`}
                              >
                                {d.dayNum}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Time Slots */}
                    <div>
                      <h3 className="text-sm font-bold text-[#141416]">Time</h3>
                      {loadingSlots ? (
                        <div className="flex items-center justify-center py-6 text-xs text-[#8A8D93]">
                          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#FF7426]" />
                          Loading slots...
                        </div>
                      ) : computedSlots.length === 0 ? (
                        <div className="mt-3 rounded-2xl bg-[#F6F6F7] px-4 py-4 text-center text-xs font-semibold text-[#8A8D93]">
                          No slots available on this date
                        </div>
                      ) : (
                        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
                          {computedSlots.map((slot) => {
                            const active = selectedTime === slot.time;
                            return (
                              <button
                                key={slot.time}
                                type="button"
                                disabled={!slot.available}
                                onClick={() => setSelectedTime(slot.time)}
                                className={`shrink-0 rounded-full px-4 py-2.5 text-xs font-semibold transition-all ${
                                  !slot.available
                                    ? "cursor-not-allowed bg-[#EEEEF0] text-[#B8BBC2] line-through opacity-70"
                                    : active
                                    ? "bg-[#FF7426] text-white orange-glow"
                                    : "bg-[#F6F6F7] text-[#141416] hover:bg-[#ECECEE]"
                                }`}
                              >
                                {slot.endTime
                                  ? `${formatTime12h(slot.time)} – ${formatTime12h(slot.endTime)}`
                                  : formatTime12h(slot.time)}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Tab: Services */}
                {activeTab === "services" && (
                  <div className="mt-5 space-y-2.5">
                    {barber.services.map((svc) => {
                      const selected = selectedServiceIds.includes(svc.id);
                      return (
                        <button
                          key={svc.id}
                          type="button"
                          onClick={() => toggleService(svc.id)}
                          className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 text-left transition-all ${
                            selected
                              ? "border-[#FF7426] bg-[#FF7426]/6"
                              : "border-black/6 bg-[#F6F6F7]"
                          }`}
                        >
                          <div>
                            <p className="text-sm font-semibold text-[#141416]">
                              {svc.name}
                            </p>
                            <p className="text-xs text-[#8A8D93]">
                              {svc.durationMin} min
                            </p>
                          </div>
                          <div className="flex items-center gap-2.5">
                            <span className="text-sm font-bold text-[#141416]">
                              {formatINR(svc.price)}
                            </span>
                            <span
                              className={`flex h-5 w-5 items-center justify-center rounded-full ${
                                selected
                                  ? "bg-[#FF7426] text-white"
                                  : "border border-black/20"
                              }`}
                            >
                              {selected && <Check className="h-3 w-3 stroke-[3]" />}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Tab: About */}
                {activeTab === "about" && (
                  <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-2xl bg-[#F6F6F7] p-3.5">
                      <p className="text-[#8A8D93]">Experience</p>
                      <p className="mt-1 text-sm font-bold text-[#141416]">
                        {barber.experienceYrs} Years
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[#F6F6F7] p-3.5">
                      <p className="text-[#8A8D93]">Specialty</p>
                      <p className="mt-1 text-sm font-bold text-[#141416]">
                        {barber.specialty}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Sticky Bar */}
            <div className="border-t border-black/6 bg-white px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <div className="mb-3 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#141416]">
                  <Calendar className="h-4 w-4 text-[#FF7426]" />
                  {formatDisplayDate(selectedDate)}
                </span>
                <span className="font-semibold text-[#8A8D93]">
                  {(() => {
                    if (!selectedTime) return "Pick time";
                    const sel = computedSlots.find((s) => s.time === selectedTime);
                    return sel?.endTime
                      ? `${formatTime12h(sel.time)} – ${formatTime12h(sel.endTime)}`
                      : formatTime12h(selectedTime);
                  })()}
                </span>
              </div>
              <button
                type="button"
                disabled={!selectedTime || selectedServiceIds.length === 0}
                onClick={() => setView("checkout")}
                className="w-full rounded-full bg-[#FF7426] py-3.5 text-sm font-bold text-white orange-glow transition-colors hover:bg-[#EB6519] disabled:opacity-40"
              >
                Book Now · {formatINR(totalAmount)}
              </button>
            </div>
          </>
        )}

        {/* VIEW 2: CHECKOUT */}
        {view === "checkout" && (
          <>
            <div className="flex items-center justify-between bg-white px-5 py-4 border-b border-black/6">
              <button
                type="button"
                onClick={() => setView("schedule")}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F6F6F7] text-[#141416]"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <h3 className="text-base font-bold text-[#141416]">Confirm Booking</h3>
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F6F6F7] text-[#8A8D93]"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {/* Compact Summary */}
              <div className="flex items-center justify-between rounded-2xl bg-white p-3.5 shadow-sm">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={barber.photoUrl}
                    alt={barber.name}
                    className="h-12 w-12 rounded-2xl object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#141416]">
                      {barber.name}
                    </p>
                    <p className="text-xs text-[#8A8D93]">
                      {formatDisplayDate(selectedDate)} · {formatTime12h(selectedTime)}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-base font-bold text-[#FF7426]">
                  {formatINR(totalAmount)}
                </span>
              </div>

              {/* Customer Inputs */}
              <div className="space-y-2.5 rounded-2xl bg-white p-4 shadow-sm">
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Your Name"
                  className="w-full rounded-xl bg-[#F6F6F7] px-4 py-3 text-sm text-[#141416] placeholder:text-[#8A8D93] focus:outline-none focus:ring-2 focus:ring-[#FF7426]/30"
                />
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Mobile Number"
                  className="w-full rounded-xl bg-[#F6F6F7] px-4 py-3 text-sm text-[#141416] placeholder:text-[#8A8D93] focus:outline-none focus:ring-2 focus:ring-[#FF7426]/30"
                />
              </div>

              {/* Payment Plan */}
              <div className="space-y-2.5 rounded-2xl bg-white p-4 shadow-sm">
                <p className="text-xs font-bold text-[#141416]">Payment</p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "FULL" as const, label: "Full", sub: formatINR(totalAmount) },
                    { id: "PARTIAL" as const, label: "Partial", sub: `${settings.partialDepositPercent}%` },
                    { id: "PAY_AT_SHOP" as const, label: "At Shop", sub: "₹0 Now" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPaymentType(opt.id)}
                      className={`rounded-2xl border py-2.5 px-2 text-center transition-all ${
                        paymentType === opt.id
                          ? "border-[#FF7426] bg-[#FF7426]/10 text-[#FF7426]"
                          : "border-transparent bg-[#F6F6F7] text-[#141416]"
                      }`}
                    >
                      <div className="text-xs font-bold">{opt.label}</div>
                      <div className="text-[11px] opacity-80">{opt.sub}</div>
                    </button>
                  ))}
                </div>

                {paymentType === "PARTIAL" && (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F6F6F7] px-3 py-2">
                    <span className="text-xs text-[#8A8D93]">Pay Now (₹)</span>
                    <input
                      type="number"
                      min={50}
                      max={totalAmount}
                      value={customPartialAmount}
                      onChange={(e) => setCustomPartialAmount(Number(e.target.value))}
                      className="w-24 rounded-lg bg-white px-2.5 py-1.5 text-right text-sm font-bold text-[#141416] focus:outline-none"
                    />
                  </div>
                )}

                {paymentType !== "PAY_AT_SHOP" && (
                  <div className="grid grid-cols-3 gap-2 pt-1">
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
                          onClick={() => setPaymentMode(m.id)}
                          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-all ${
                            paymentMode === m.id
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
                )}
              </div>

              {error && (
                <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-600">
                  {error}
                </p>
              )}
            </div>

            <div className="border-t border-black/6 bg-white px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                disabled={submitting}
                onClick={handlePayClick}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#FF7426] py-3.5 text-sm font-bold text-white orange-glow hover:bg-[#EB6519] disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : payableNow > 0 ? (
                  `Pay ${formatINR(payableNow)}${balanceAtShop > 0 ? ` · Due ${formatINR(balanceAtShop)}` : ""}`
                ) : (
                  "Confirm Booking"
                )}
              </button>
            </div>
          </>
        )}

        {/* VIEW 3: QR TICKET CARD */}
        {view === "ticket" && savedTicket && (
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#141416]">Your QR Ticket</h3>
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#141416] shadow-sm"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <QrTicketCard ticket={savedTicket} />

            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-full bg-[#141416] py-3.5 text-sm font-bold text-white"
            >
              Done
            </button>
          </div>
        )}

        {/* Razorpay Checkout Modal */}
        {razorpayModalOpen && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/60 p-5 backdrop-blur-xs">
            <div className="w-full max-w-xs rounded-3xl bg-white p-5 shadow-2xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-[#3395FF]" />
                  <span className="text-sm font-bold text-[#141416]">Razorpay</span>
                </div>
                <span className="text-base font-bold text-[#FF7426]">
                  {formatINR(payableNow)}
                </span>
              </div>

              <div className="my-4 rounded-2xl bg-[#F6F6F7] p-3 text-xs flex justify-between">
                <span className="text-[#8A8D93]">Mode</span>
                <strong className="text-[#141416]">{paymentMode}</strong>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setRazorpayModalOpen(false)}
                  className="flex-1 rounded-full bg-[#F6F6F7] py-2.5 text-xs font-bold text-[#141416]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() =>
                    finalizeBooking(`pay_rzp_${Math.random().toString(36).slice(2, 10)}`)
                  }
                  className="flex flex-1 items-center justify-center rounded-full bg-[#3395FF] py-2.5 text-xs font-bold text-white"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    `Pay ${formatINR(payableNow)}`
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
