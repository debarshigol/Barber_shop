"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  IndianRupee,
  Clock3,
  CheckCircle2,
  Smartphone,
  CreditCard,
  Banknote,
  ScanLine,
  Loader2,
} from "lucide-react";
import { formatINR, formatDisplayDate, formatTime12h } from "@/lib/format";

interface AnalyticsData {
  range: "daily" | "weekly" | "monthly";
  rangeLabel: string;
  summary: {
    totalCustomers: number;
    completedVisits: number;
    upcomingVisits: number;
    totalSalesCollected: number;
    totalBilled: number;
    pendingBalance: number;
    fullPaidCount: number;
    partialPaidCount: number;
    unpaidCount: number;
    avgTicketSize: number;
    whatsappNotificationsSent: number;
  };
  horizons: {
    daily: { customers: number; sales: number };
    weekly: { customers: number; sales: number };
    monthly: { customers: number; sales: number };
  };
  paymentModes: {
    mode: "UPI" | "CARD" | "CASH";
    amount: number;
    count: number;
    percentage: number;
  }[];
  series: {
    key: string;
    label: string;
    customers: number;
    revenue: number;
  }[];
  barberPerformance: {
    id: string;
    name: string;
    role: string;
    photoUrl: string;
    isAvailable: boolean;
    bookings: number;
    revenue: number;
    pending: number;
  }[];
  recentBookings: {
    id: string;
    bookingCode: string;
    customerName: string;
    barberName: string;
    appointmentDate: string;
    appointmentTime: string;
    status: string;
    totalAmount: number;
    paidAmount: number;
    paymentStatus: string;
    paymentMode: string;
  }[];
}

export default function AdminDashboardPage() {
  const [range, setRange] = useState<"daily" | "weekly" | "monthly">("weekly");
  const [chartMetric, setChartMetric] = useState<"revenue" | "customers">("revenue");
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`/api/analytics?range=${range}`);
        if (res.ok) {
          const json = await res.json();
          if (active) setData(json);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [range]);

  const maxChartVal = data
    ? Math.max(
        1,
        ...data.series.map((s) =>
          chartMetric === "revenue" ? s.revenue : s.customers
        )
      )
    : 1;

  return (
    <div className="space-y-5">
      {/* Header & Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-[#141416]">Dashboard</h1>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-full bg-white p-1 shadow-sm">
            {(["daily", "weekly", "monthly"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`rounded-full px-4 py-1.5 text-xs font-bold capitalize transition-all ${
                  range === r
                    ? "bg-[#FF7426] text-white"
                    : "text-[#8A8D93] hover:text-[#141416]"
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <Link
            href="/admin/scan"
            className="hidden items-center gap-1.5 rounded-full bg-[#141416] px-4 py-2 text-xs font-bold text-white sm:inline-flex"
          >
            <ScanLine className="h-3.5 w-3.5 text-[#FF7426]" />
            Scan QR
          </Link>
        </div>
      </div>

      {/* Daily / Weekly / Monthly Quick Strip */}
      {data && (
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
          {[
            { id: "daily" as const, label: "Today", item: data.horizons.daily },
            { id: "weekly" as const, label: "7 Days", item: data.horizons.weekly },
            { id: "monthly" as const, label: "30 Days", item: data.horizons.monthly },
          ].map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => setRange(h.id)}
              className={`soft-card rounded-3xl p-3.5 text-left transition-all sm:p-4 ${
                range === h.id ? "ring-2 ring-[#FF7426]" : ""
              }`}
            >
              <p className="text-[11px] font-medium text-[#8A8D93]">{h.label}</p>
              <p className="mt-1 text-lg font-bold text-[#141416] sm:text-xl">
                {formatINR(h.item.sales)}
              </p>
              <p className="text-[11px] font-semibold text-[#FF7426]">
                {h.item.customers} visits
              </p>
            </button>
          ))}
        </div>
      )}

      {loading && !data ? (
        <div className="flex items-center justify-center py-20 text-xs text-[#8A8D93]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#FF7426]" />
          Loading...
        </div>
      ) : (
        data && (
          <>
            {/* KPI Grid */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="soft-card rounded-3xl p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#8A8D93]">
                    Customers
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FF7426]/12 text-[#FF7426]">
                    <Users className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-bold text-[#141416]">
                  {data.summary.totalCustomers}
                </p>
              </div>

              <div className="soft-card rounded-3xl p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#8A8D93]">Sales</span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-600">
                    <IndianRupee className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-bold text-emerald-600">
                  {formatINR(data.summary.totalSalesCollected)}
                </p>
              </div>

              <div className="soft-card rounded-3xl p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#8A8D93]">
                    Pending
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-500/15 text-amber-600">
                    <Clock3 className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-bold text-[#FF7426]">
                  {formatINR(data.summary.pendingBalance)}
                </p>
              </div>

              <div className="soft-card rounded-3xl p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#8A8D93]">
                    Full / Partial
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-500/12 text-sky-600">
                    <CheckCircle2 className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-bold text-[#141416]">
                  {data.summary.fullPaidCount}{" "}
                  <span className="text-sm font-medium text-[#8A8D93]">
                    / {data.summary.partialPaidCount}
                  </span>
                </p>
              </div>
            </div>

            {/* Chart & Payment Modes */}
            <div className="grid gap-4 lg:grid-cols-3">
              <div className="soft-card rounded-[28px] p-5 lg:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[#141416]">
                    {range === "daily"
                      ? "Daily Trend"
                      : range === "weekly"
                      ? "Weekly Trend"
                      : "Monthly Trend"}
                  </h2>
                  <div className="inline-flex rounded-full bg-[#F6F6F7] p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setChartMetric("revenue")}
                      className={`rounded-full px-3 py-1 font-bold ${
                        chartMetric === "revenue"
                          ? "bg-[#141416] text-white"
                          : "text-[#8A8D93]"
                      }`}
                    >
                      Sales
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartMetric("customers")}
                      className={`rounded-full px-3 py-1 font-bold ${
                        chartMetric === "customers"
                          ? "bg-[#141416] text-white"
                          : "text-[#8A8D93]"
                      }`}
                    >
                      Visits
                    </button>
                  </div>
                </div>

                <div className="mt-5 flex h-48 items-end gap-2 sm:gap-3">
                  {data.series.map((pt) => {
                    const value =
                      chartMetric === "revenue" ? pt.revenue : pt.customers;
                    const heightPct = Math.max(
                      value > 0 ? 12 : 4,
                      Math.round((value / maxChartVal) * 100)
                    );
                    return (
                      <div
                        key={pt.key}
                        className="flex h-full flex-1 flex-col items-center justify-end gap-1"
                      >
                        <span className="text-[10px] font-bold text-[#5A5D64]">
                          {chartMetric === "revenue"
                            ? value > 0
                              ? `₹${value}`
                              : "0"
                            : value}
                        </span>
                        <div className="flex w-full flex-1 items-end">
                          <div
                            style={{ height: `${heightPct}%` }}
                            className={`w-full rounded-t-xl transition-all ${
                              value > 0 ? "bg-[#FF7426]" : "bg-[#ECECEE]"
                            }`}
                          />
                        </div>
                        <span className="max-w-full truncate text-[10px] text-[#8A8D93]">
                          {pt.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="soft-card rounded-[28px] p-5">
                <h2 className="text-sm font-bold text-[#141416]">
                  Payment Modes
                </h2>
                <div className="mt-5 space-y-4">
                  {data.paymentModes.map((pm) => {
                    const Icon =
                      pm.mode === "UPI"
                        ? Smartphone
                        : pm.mode === "CARD"
                        ? CreditCard
                        : Banknote;
                    const color =
                      pm.mode === "UPI"
                        ? "bg-emerald-500"
                        : pm.mode === "CARD"
                        ? "bg-sky-500"
                        : "bg-[#FF7426]";
                    return (
                      <div key={pm.mode} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1.5 font-bold text-[#141416]">
                            <Icon className="h-3.5 w-3.5 text-[#FF7426]" />
                            {pm.mode}
                          </span>
                          <span className="font-bold text-[#141416]">
                            {formatINR(pm.amount)}{" "}
                            <span className="font-normal text-[#8A8D93]">
                              ({pm.percentage}%)
                            </span>
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#F2F2F4]">
                          <div
                            style={{ width: `${pm.percentage}%` }}
                            className={`h-full rounded-full ${color}`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Barber Leaderboard + Recent Bookings */}
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="soft-card rounded-[28px] p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#141416]">Barbers</h2>
                  <Link
                    href="/admin/barbers"
                    className="text-xs font-semibold text-[#FF7426]"
                  >
                    Manage
                  </Link>
                </div>

                <div className="mt-4 space-y-2.5">
                  {data.barberPerformance.map((bp) => (
                    <div
                      key={bp.id}
                      className="flex items-center justify-between rounded-2xl bg-[#F6F6F7] p-3"
                    >
                      <div className="flex items-center gap-3">
                        <img
                          src={bp.photoUrl}
                          alt={bp.name}
                          className="h-10 w-10 rounded-full object-cover"
                        />
                        <div>
                          <p className="text-xs font-bold text-[#141416]">
                            {bp.name}
                          </p>
                          <p className="text-[11px] text-[#8A8D93]">
                            {bp.bookings} visits
                          </p>
                        </div>
                      </div>
                      <p className="text-sm font-bold text-[#141416]">
                        {formatINR(bp.revenue)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="soft-card rounded-[28px] p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#141416]">
                    Recent Bookings
                  </h2>
                  <Link
                    href="/admin/bookings"
                    className="text-xs font-semibold text-[#FF7426]"
                  >
                    See All
                  </Link>
                </div>

                <div className="mt-4 space-y-2.5">
                  {data.recentBookings.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-[#F6F6F7] p-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[#141416]">
                          {b.customerName}{" "}
                          <span className="font-semibold text-[#FF7426]">
                            {b.bookingCode}
                          </span>
                        </p>
                        <p className="truncate text-[11px] text-[#8A8D93]">
                          {b.barberName} · {formatDisplayDate(b.appointmentDate)}{" "}
                          {formatTime12h(b.appointmentTime)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xs font-bold text-[#141416]">
                          {formatINR(b.paidAmount)}/{formatINR(b.totalAmount)}
                        </p>
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            b.paymentStatus === "FULL_PAID"
                              ? "bg-emerald-500/15 text-emerald-600"
                              : b.paymentStatus === "PARTIAL_PAID"
                              ? "bg-[#FF7426]/15 text-[#FF7426]"
                              : "bg-rose-500/15 text-rose-600"
                          }`}
                        >
                          {b.paymentStatus === "FULL_PAID"
                            ? b.paymentMode
                            : b.paymentStatus === "PARTIAL_PAID"
                            ? `Partial · ${b.paymentMode}`
                            : "Unpaid"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )
      )}
    </div>
  );
}
