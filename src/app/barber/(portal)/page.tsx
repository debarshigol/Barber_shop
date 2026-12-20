"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Search,
  ScanLine,
  MoreVertical,
  Scissors,
  CheckCircle2,
  Wallet,
  MessageCircle,
  Loader2,
  LogOut,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { formatINR, formatTime12h, getTodayISO } from "@/lib/format";

interface CalendarBooking {
  id: string;
  bookingCode: string;
  customerName: string;
  customerPhone: string;
  services: { name: string; price: number; durationMin: number }[];
  appointmentDate: string;
  appointmentTime: string;
  endTime: string;
  durationMin: number;
  status: string;
  totalAmount: number;
  paidAmount: number;
  paymentStatus: string;
  paymentMode: string;
}

interface BarberDashboardPayload {
  barber: {
    id: string;
    name: string;
    role: string;
    photoUrl: string;
  };
  selectedDate: string;
  dayBookings: CalendarBooking[];
  dateCounts: Record<string, number>;
}

function getDateWindow(centerISO: string) {
  const [y, m, d] = centerISO.split("-").map(Number);
  const base = new Date(y, (m || 1) - 1, d || 1);
  const result = [];
  for (let offset = -3; offset <= 10; offset++) {
    const dt = new Date(base);
    dt.setDate(base.getDate() + offset);
    const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
      dt.getDate()
    ).padStart(2, "0")}`;
    result.push({
      iso,
      weekday: dt.toLocaleDateString("en-IN", { weekday: "short" }),
      fullWeekday: dt.toLocaleDateString("en-IN", { weekday: "long" }),
      dayNum: String(dt.getDate()),
      monthShort: dt.toLocaleDateString("en-IN", { month: "short" }),
    });
  }
  return result;
}

function getMonthGrid(year: number, monthIndex: number) {
  const firstDay = new Date(year, monthIndex, 1);
  const startWeekday = firstDay.getDay(); // 0 = Sun
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: ({ iso: string; dayNum: number } | null)[] = [];

  for (let i = 0; i < startWeekday; i++) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    cells.push({ iso, dayNum: day });
  }
  return cells;
}

export default function BarberCalendarPage() {
  const router = useRouter();
  const todayISO = useMemo(() => getTodayISO(), []);

  const [selectedDate, setSelectedDate] = useState(todayISO);
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState(() => {
    const [y, m] = todayISO.split("-").map(Number);
    return { year: y, month: (m || 1) - 1 };
  });

  const dateStrip = useMemo(() => getDateWindow(selectedDate), [selectedDate]);
  const monthGrid = useMemo(
    () => getMonthGrid(viewMonth.year, viewMonth.month),
    [viewMonth.year, viewMonth.month]
  );

  function openOrToggleMonthPicker() {
    if (!monthPickerOpen) {
      const [y, m] = selectedDate.split("-").map(Number);
      setViewMonth({ year: y, month: (m || 1) - 1 });
    }
    setMonthPickerOpen((v) => !v);
  }

  function shiftViewMonth(delta: number) {
    setViewMonth((prev) => {
      const dt = new Date(prev.year, prev.month + delta, 1);
      return { year: dt.getFullYear(), month: dt.getMonth() };
    });
  }

  function selectDateFromCalendar(iso: string) {
    setSelectedDate(iso);
    const [y, m] = iso.split("-").map(Number);
    setViewMonth({ year: y, month: (m || 1) - 1 });
    setMonthPickerOpen(false);
  }

  const viewMonthLabel = useMemo(() => {
    const dt = new Date(viewMonth.year, viewMonth.month, 1);
    return dt.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  }, [viewMonth.year, viewMonth.month]);

  const viewMonthPrefix = `${viewMonth.year}-${String(viewMonth.month + 1).padStart(2, "0")}`;
  const [statusFilter, setStatusFilter] = useState<"ALL" | "CONFIRMED" | "IN_PROGRESS" | "COMPLETED">("ALL");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [data, setData] = useState<BarberDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Settle balance modal
  const [settling, setSettling] = useState<CalendarBooking | null>(null);
  const [settleMode, setSettleMode] = useState<"UPI" | "CARD" | "CASH">("UPI");

  const loadSchedule = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/barber/dashboard?date=${encodeURIComponent(selectedDate)}&range=daily`,
        { cache: "no-store" }
      );
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  async function updateBooking(
    id: string,
    payload: {
      status?: string;
      collectPayment?: { amount: number; mode: "UPI" | "CARD" | "CASH" };
    }
  ) {
    setBusyId(id);
    setActiveMenuId(null);
    try {
      const res = await fetch(`/api/barber/bookings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setSettling(null);
        await loadSchedule();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/barber", { method: "DELETE" });
    router.push("/barber/login");
    router.refresh();
  }

  const selectedDateObj = useMemo(() => {
    const [y, m, d] = selectedDate.split("-").map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    return {
      monthLong: dt.toLocaleDateString("en-IN", { month: "long" }),
      monthYear: dt.toLocaleDateString("en-IN", { month: "long", year: "numeric" }),
      dayHeading: `${dt.toLocaleDateString("en-IN", { weekday: "long" })} ${dt.getDate()}`,
    };
  }, [selectedDate]);

  const visibleBookings = useMemo(() => {
    const list = data?.dayBookings || [];
    return list.filter((b) => {
      if (statusFilter !== "ALL" && b.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          b.customerName.toLowerCase().includes(q) ||
          b.customerPhone.toLowerCase().includes(q) ||
          b.bookingCode.toLowerCase().includes(q)
        );
      }
      return b.status !== "CANCELLED";
    });
  }, [data, statusFilter, searchQuery]);

  const activeCount = (data?.dayBookings || []).filter(
    (b) => b.status !== "CANCELLED"
  ).length;

  return (
    <div className="space-y-5">
      {/* Top Bar (Matching Reference Screenshot) */}
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          {data?.barber?.photoUrl ? (
            <img
              src={data.barber.photoUrl}
              alt={data.barber.name}
              className="h-11 w-11 rounded-full object-cover ring-2 ring-white shadow-sm"
            />
          ) : (
            <div className="h-11 w-11 rounded-full bg-white/80" />
          )}
          <div className="md:hidden">
            <p className="text-xs font-bold text-[#141416]">
              {data?.barber?.name}
            </p>
            <p className="text-[11px] text-[#6C6F75]">{data?.barber?.role}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Search bookings"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-black/10 bg-white/60 text-[#141416] backdrop-blur-md hover:bg-white"
          >
            <Search className="h-4.5 w-4.5" />
          </button>

          <Link
            href="/barber/scan"
            aria-label="Scan QR"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[#141416] text-white shadow-md hover:bg-black"
          >
            <ScanLine className="h-4.5 w-4.5 text-[#FF7426]" />
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white/70 text-rose-500 backdrop-blur-md md:hidden"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Hero Title (Matching Reference Screenshot) */}
      <div>
        <h1 className="text-3xl font-bold leading-tight tracking-tight text-[#141416] sm:text-4xl">
          Schedule in Your
          <span className="mt-1 flex items-center gap-2.5">
            <button
              type="button"
              onClick={openOrToggleMonthPicker}
              aria-label="Open full month calendar"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#FF8B3D] to-[#F5B041] text-white shadow-sm transition-transform hover:scale-105"
            >
              <Calendar className="h-5 w-5" />
            </button>
            Calendar
          </span>
        </h1>
      </div>

      {searchOpen && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A8D93]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search customer or code"
            className="w-full rounded-full bg-white/90 py-3 pl-10 pr-4 text-xs text-[#141416] shadow-sm focus:outline-none"
          />
        </div>
      )}

      {/* Filter Pill Bar (Matching Reference Screenshot) */}
      <div className="no-scrollbar flex items-center gap-2.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={openOrToggleMonthPicker}
          className={`inline-flex shrink-0 items-center gap-2.5 rounded-full border px-4 py-2 text-xs font-semibold backdrop-blur-md transition-all ${
            monthPickerOpen
              ? "border-[#FF7426] bg-[#FF7426] text-white orange-glow"
              : "border-black/10 bg-white/65 text-[#141416] hover:bg-white"
          }`}
        >
          {selectedDateObj.monthLong}
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-full ${
              monthPickerOpen ? "bg-white/20 text-white" : "bg-white text-[#141416]"
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter("ALL")}
          className={`inline-flex shrink-0 items-center gap-2.5 rounded-full py-1.5 pl-4 pr-1.5 text-xs font-bold transition-all ${
            statusFilter === "ALL"
              ? "bg-[#141416] text-white"
              : "border border-black/10 bg-white/65 text-[#141416]"
          }`}
        >
          <span>All</span>
          <span
            className={`flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-xs font-bold ${
              statusFilter === "ALL"
                ? "bg-white text-[#141416]"
                : "bg-[#141416]/10 text-[#141416]"
            }`}
          >
            {activeCount}
          </span>
        </button>

        {(
          [
            { id: "CONFIRMED", label: "Upcoming" },
            { id: "IN_PROGRESS", label: "In Chair" },
            { id: "COMPLETED", label: "Done" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`shrink-0 rounded-full px-4 py-2.5 text-xs font-semibold transition-all ${
              statusFilter === tab.id
                ? "bg-[#FF7426] text-white"
                : "border border-black/10 bg-white/65 text-[#141416] backdrop-blur-md"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Full Month Interactive Calendar (when Calendar icon/pill is clicked) */}
      {monthPickerOpen && (
        <div className="soft-card rounded-[28px] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => shiftViewMonth(-1)}
              aria-label="Previous month"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F4F5F7] text-[#141416] hover:bg-[#E8E9EC]"
            >
              <ChevronLeft className="h-4.5 w-4.5" />
            </button>

            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-[#141416]">
                {viewMonthLabel}
              </span>
              {(() => {
                const monthTotal = Object.entries(data?.dateCounts || {}).reduce(
                  (sum, [k, v]) => (k.startsWith(viewMonthPrefix) ? sum + v : sum),
                  0
                );
                return monthTotal > 0 ? (
                  <span className="rounded-full bg-[#FF7426]/12 px-2.5 py-0.5 text-[11px] font-bold text-[#FF7426]">
                    {monthTotal}
                  </span>
                ) : null;
              })()}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => selectDateFromCalendar(todayISO)}
                className="rounded-full bg-[#F4F5F7] px-3 py-1.5 text-[11px] font-bold text-[#141416] hover:bg-[#E8E9EC]"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => shiftViewMonth(1)}
                aria-label="Next month"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F4F5F7] text-[#141416] hover:bg-[#E8E9EC]"
              >
                <ChevronRight className="h-4.5 w-4.5" />
              </button>
            </div>
          </div>

          {/* Weekday labels */}
          <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#8A8D93]">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((wd) => (
              <div key={wd} className="py-1">
                {wd}
              </div>
            ))}
          </div>

          {/* Day Grid */}
          <div className="mt-1 grid grid-cols-7 gap-1">
            {monthGrid.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} className="h-11" />;
              }
              const isSelected = selectedDate === cell.iso;
              const isToday = todayISO === cell.iso;
              const bookingCount = data?.dateCounts?.[cell.iso] || 0;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => selectDateFromCalendar(cell.iso)}
                  className={`relative flex h-11 flex-col items-center justify-center rounded-2xl text-xs font-bold transition-all ${
                    isSelected
                      ? "bg-[#FF7426] text-white orange-glow"
                      : isToday
                      ? "bg-[#141416] text-white"
                      : bookingCount > 0
                      ? "bg-[#FFF4EC] text-[#141416] hover:bg-[#FFE8D6]"
                      : "text-[#141416] hover:bg-[#F4F5F7]"
                  }`}
                >
                  <span>{cell.dayNum}</span>
                  {bookingCount > 0 && (
                    <span
                      className={`mt-0.5 h-1.5 w-1.5 rounded-full ${
                        isSelected ? "bg-white" : "bg-[#FF7426]"
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Month & Capsule Date Strip (Matching Reference Screenshot) */}
      <div>
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={openOrToggleMonthPicker}
            className="text-base font-bold text-[#141416] hover:text-[#FF7426]"
          >
            {selectedDateObj.monthYear}
          </button>
          {selectedDate !== todayISO && (
            <button
              type="button"
              onClick={() => selectDateFromCalendar(todayISO)}
              className="text-xs font-bold text-[#FF7426]"
            >
              Today
            </button>
          )}
        </div>

        <div className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto pb-1">
          {dateStrip.map((d) => {
            const active = selectedDate === d.iso;
            const count = data?.dateCounts?.[d.iso] || 0;
            return (
              <button
                key={d.iso}
                type="button"
                onClick={() => setSelectedDate(d.iso)}
                className={`relative flex min-w-[60px] flex-col items-center rounded-full py-2.5 px-1.5 transition-all ${
                  active
                    ? "bg-white shadow-[0_8px_24px_rgba(20,20,22,0.08)]"
                    : "bg-white/45 backdrop-blur-sm hover:bg-white/70"
                }`}
              >
                <span
                  className={`text-xs font-medium ${
                    active ? "font-bold text-[#141416]" : "text-[#5A5D64]"
                  }`}
                >
                  {d.weekday}
                </span>
                <span
                  className={`mt-2 flex h-11 w-11 items-center justify-center rounded-full text-sm font-bold transition-all ${
                    active
                      ? "bg-[#FF7426] text-white orange-glow"
                      : "bg-white text-[#141416]"
                  }`}
                >
                  {d.dayNum}
                </span>
                {count > 0 && !active && (
                  <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[#FF7426]" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Day Header + Visitors Count (Matching Reference Screenshot) */}
      <div className="flex items-baseline justify-between pt-1">
        <h3 className="text-lg font-bold text-[#141416]">
          {selectedDateObj.dayHeading}
        </h3>
        <span className="text-sm font-semibold text-[#5A5D64]">
          {String(visibleBookings.length).padStart(2, "0")} Visitor
          {visibleBookings.length === 1 ? "" : "s"}
        </span>
      </div>

      {/* Sequential Timeline Feed (One Booking After Another) */}
      {loading ? (
        <div className="flex items-center justify-center py-16 text-xs text-[#6C6F75]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#FF7426]" />
          Loading...
        </div>
      ) : visibleBookings.length === 0 ? (
        <div className="rounded-[26px] bg-white/80 p-10 text-center backdrop-blur-md">
          <Calendar className="mx-auto h-9 w-9 text-[#C4C6CC]" />
          <p className="mt-2.5 text-sm font-bold text-[#141416]">
            No Bookings Scheduled
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {visibleBookings.map((b) => {
            const balanceDue = Math.max(0, b.totalAmount - b.paidAmount);
            const start12 = formatTime12h(b.appointmentTime);
            const [startClock, startPeriod] = start12.split(" ");
            const end12 = formatTime12h(b.endTime);
            const [endClock, endPeriod] = end12.split(" ");
            const isMenuOpen = activeMenuId === b.id;

            const accentColor =
              b.status === "IN_PROGRESS"
                ? "bg-[#FF7426]"
                : b.status === "COMPLETED"
                ? "bg-emerald-500"
                : "bg-[#141416]";

            return (
              <div key={b.id} className="flex items-stretch gap-3">
                {/* Left Time Axis */}
                <div className="flex w-14 shrink-0 flex-col justify-between py-1 text-right text-[11px] font-medium text-[#5A5D64]">
                  <div>
                    <p className="font-bold text-[#141416]">{startClock}</p>
                    <p className="text-[10px] lowercase">{startPeriod}</p>
                  </div>
                  <div className="opacity-65">
                    <p>{endClock}</p>
                    <p className="text-[10px] lowercase">{endPeriod}</p>
                  </div>
                </div>

                {/* Right Appointment Card */}
                <div className="relative flex flex-1 overflow-visible rounded-[22px] bg-white/95 shadow-[0_6px_22px_-8px_rgba(20,20,22,0.09)]">
                  <div
                    className={`w-1.5 shrink-0 rounded-l-[22px] ${accentColor}`}
                  />

                  <div className="flex flex-1 flex-col justify-between gap-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="truncate text-base font-bold text-[#141416]">
                            {b.customerName}
                          </h4>
                          {b.status === "IN_PROGRESS" && (
                            <span className="shrink-0 rounded-full bg-[#FF7426]/15 px-2 py-0.5 text-[10px] font-bold text-[#FF7426]">
                              In Chair
                            </span>
                          )}
                          {b.status === "COMPLETED" && (
                            <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              Done
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-[#6C6F75]">
                          {b.services.map((s) => s.name).join(" & ")}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="rounded-full bg-[#F4F5F7] px-3 py-1.5 text-[11px] font-semibold text-[#5A5D64]">
                          {b.appointmentTime} - {b.endTime}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveMenuId(isMenuOpen ? null : b.id)
                          }
                          aria-label="Actions"
                          className="flex h-8 w-8 items-center justify-center rounded-full border border-black/8 bg-white text-[#141416]"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Compact Bottom Row: Payment & Quick Action */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/5 pt-2.5 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#141416]">
                          {formatINR(b.paidAmount)}/{formatINR(b.totalAmount)}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            balanceDue === 0
                              ? "bg-emerald-500/12 text-emerald-700"
                              : "bg-[#FF7426]/12 text-[#FF7426]"
                          }`}
                        >
                          {balanceDue === 0
                            ? `Paid (${b.paymentMode})`
                            : `Due ${formatINR(balanceDue)}`}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {b.status === "CONFIRMED" && (
                          <button
                            type="button"
                            disabled={busyId === b.id}
                            onClick={() =>
                              updateBooking(b.id, { status: "IN_PROGRESS" })
                            }
                            className="inline-flex items-center gap-1 rounded-full bg-[#FF7426] px-3 py-1 text-[11px] font-bold text-white"
                          >
                            <Scissors className="h-3 w-3" />
                            Start
                          </button>
                        )}
                        {b.status === "IN_PROGRESS" && (
                          <button
                            type="button"
                            disabled={busyId === b.id}
                            onClick={() =>
                              updateBooking(b.id, { status: "COMPLETED" })
                            }
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Finish
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Action Popover */}
                  {isMenuOpen && (
                    <div className="absolute right-3 top-14 z-20 w-44 rounded-2xl border border-black/8 bg-white p-1.5 shadow-xl">
                      {balanceDue > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveMenuId(null);
                            setSettling(b);
                            setSettleMode("UPI");
                          }}
                          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#141416] hover:bg-[#F6F6F7]"
                        >
                          <Wallet className="h-3.5 w-3.5 text-[#FF7426]" />
                          Collect {formatINR(balanceDue)}
                        </button>
                      )}
                      <a
                        href={`https://wa.me/${b.customerPhone.replace(/[^\d]/g, "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setActiveMenuId(null)}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#141416] hover:bg-[#F6F6F7]"
                      >
                        <MessageCircle className="h-3.5 w-3.5 text-[#199E49]" />
                        WhatsApp
                      </a>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Collect Balance Modal */}
      {settling && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center sm:p-4">
          <div className="w-full max-w-sm rounded-t-[28px] bg-white p-6 shadow-2xl sm:rounded-[28px] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#141416]">
                Collect {formatINR(Math.max(0, settling.totalAmount - settling.paidAmount))}
              </h3>
              <button
                type="button"
                onClick={() => setSettling(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F6F6F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(["UPI", "CARD", "CASH"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSettleMode(m)}
                  className={`rounded-full py-2.5 text-xs font-bold ${
                    settleMode === m
                      ? "bg-[#141416] text-white"
                      : "bg-[#F6F6F7] text-[#5A5D64]"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() =>
                updateBooking(settling.id, {
                  collectPayment: {
                    amount: Math.max(1, settling.totalAmount - settling.paidAmount),
                    mode: settleMode,
                  },
                })
              }
              className="w-full rounded-full bg-[#FF7426] py-3.5 text-sm font-bold text-white orange-glow"
            >
              Confirm ({settleMode})
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
