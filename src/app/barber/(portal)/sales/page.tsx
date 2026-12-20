"use client";

import { useEffect, useState } from "react";
import {
  Users,
  IndianRupee,
  Clock3,
  CheckCircle2,
  Smartphone,
  CreditCard,
  Banknote,
  Loader2,
} from "lucide-react";
import { formatINR } from "@/lib/format";

interface BarberSalesData {
  sales: {
    range: "daily" | "weekly" | "monthly";
    totalCustomers: number;
    totalSalesCollected: number;
    pendingBalance: number;
    fullPaidCount: number;
    partialPaidCount: number;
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
  };
}

export default function BarberSalesPage() {
  const [range, setRange] = useState<"daily" | "weekly" | "monthly">("weekly");
  const [metric, setMetric] = useState<"revenue" | "customers">("revenue");
  const [data, setData] = useState<BarberSalesData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/barber/dashboard?range=${range}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json) setData(json);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [range]);

  const sales = data?.sales;
  const maxVal = sales
    ? Math.max(
        1,
        ...sales.series.map((s) =>
          metric === "revenue" ? s.revenue : s.customers
        )
      )
    : 1;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-[#141416]">My Sales</h1>

        <div className="inline-flex rounded-full bg-white p-1 shadow-sm">
          {(["daily", "weekly", "monthly"] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`rounded-full px-4 py-1.5 text-xs font-bold capitalize ${
                range === r
                  ? "bg-[#FF7426] text-white"
                  : "text-[#8A8D93] hover:text-[#141416]"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {loading && !sales ? (
        <div className="flex items-center justify-center py-20 text-xs text-[#6C6F75]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#FF7426]" />
          Loading...
        </div>
      ) : (
        sales && (
          <>
            {/* Horizon Strip */}
            <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
              {[
                { id: "daily" as const, label: "Today", item: sales.horizons.daily },
                { id: "weekly" as const, label: "7 Days", item: sales.horizons.weekly },
                { id: "monthly" as const, label: "30 Days", item: sales.horizons.monthly },
              ].map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setRange(h.id)}
                  className={`soft-card rounded-3xl p-3.5 text-left ${
                    range === h.id ? "ring-2 ring-[#FF7426]" : ""
                  }`}
                >
                  <p className="text-[11px] font-medium text-[#8A8D93]">
                    {h.label}
                  </p>
                  <p className="mt-1 text-lg font-bold text-[#141416]">
                    {formatINR(h.item.sales)}
                  </p>
                  <p className="text-[11px] font-semibold text-[#FF7426]">
                    {h.item.customers} visits
                  </p>
                </button>
              ))}
            </div>

            {/* KPI Grid */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="soft-card rounded-3xl p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#8A8D93]">Visits</span>
                  <Users className="h-4 w-4 text-[#FF7426]" />
                </div>
                <p className="mt-2 text-2xl font-bold text-[#141416]">
                  {sales.totalCustomers}
                </p>
              </div>
              <div className="soft-card rounded-3xl p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#8A8D93]">Collected</span>
                  <IndianRupee className="h-4 w-4 text-emerald-600" />
                </div>
                <p className="mt-2 text-2xl font-bold text-emerald-600">
                  {formatINR(sales.totalSalesCollected)}
                </p>
              </div>
              <div className="soft-card rounded-3xl p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#8A8D93]">Pending</span>
                  <Clock3 className="h-4 w-4 text-[#FF7426]" />
                </div>
                <p className="mt-2 text-2xl font-bold text-[#FF7426]">
                  {formatINR(sales.pendingBalance)}
                </p>
              </div>
              <div className="soft-card rounded-3xl p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#8A8D93]">Full / Partial</span>
                  <CheckCircle2 className="h-4 w-4 text-sky-600" />
                </div>
                <p className="mt-2 text-2xl font-bold text-[#141416]">
                  {sales.fullPaidCount} / {sales.partialPaidCount}
                </p>
              </div>
            </div>

            {/* Chart */}
            <div className="soft-card rounded-[28px] p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#141416]">Trend</h2>
                <div className="inline-flex rounded-full bg-[#F6F6F7] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setMetric("revenue")}
                    className={`rounded-full px-3 py-1 font-bold ${
                      metric === "revenue"
                        ? "bg-[#141416] text-white"
                        : "text-[#8A8D93]"
                    }`}
                  >
                    Sales
                  </button>
                  <button
                    type="button"
                    onClick={() => setMetric("customers")}
                    className={`rounded-full px-3 py-1 font-bold ${
                      metric === "customers"
                        ? "bg-[#141416] text-white"
                        : "text-[#8A8D93]"
                    }`}
                  >
                    Visits
                  </button>
                </div>
              </div>

              <div className="mt-5 flex h-44 items-end gap-2 sm:gap-3">
                {sales.series.map((pt) => {
                  const val = metric === "revenue" ? pt.revenue : pt.customers;
                  const hPct = Math.max(
                    val > 0 ? 12 : 4,
                    Math.round((val / maxVal) * 100)
                  );
                  return (
                    <div
                      key={pt.key}
                      className="flex h-full flex-1 flex-col items-center justify-end gap-1"
                    >
                      <span className="text-[10px] font-bold text-[#5A5D64]">
                        {metric === "revenue" ? (val > 0 ? `₹${val}` : "0") : val}
                      </span>
                      <div className="flex w-full flex-1 items-end">
                        <div
                          style={{ height: `${hPct}%` }}
                          className={`w-full rounded-t-xl ${
                            val > 0 ? "bg-[#FF7426]" : "bg-[#ECECEE]"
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

            {/* Payment Modes */}
            <div className="soft-card rounded-[28px] p-5 space-y-4">
              <h2 className="text-sm font-bold text-[#141416]">Payment Modes</h2>
              {sales.paymentModes.map((pm) => {
                const Icon =
                  pm.mode === "UPI"
                    ? Smartphone
                    : pm.mode === "CARD"
                    ? CreditCard
                    : Banknote;
                return (
                  <div key={pm.mode} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#141416]">
                        <Icon className="h-3.5 w-3.5 text-[#FF7426]" />
                        {pm.mode}
                      </span>
                      <span className="font-bold text-[#141416]">
                        {formatINR(pm.amount)} ({pm.percentage}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#F2F2F4]">
                      <div
                        style={{ width: `${pm.percentage}%` }}
                        className="h-full rounded-full bg-[#FF7426]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )
      )}
    </div>
  );
}
