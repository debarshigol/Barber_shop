"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, Phone, MessageCircle, Loader2, Users } from "lucide-react";
import { formatINR, formatDisplayDate } from "@/lib/format";

interface BarberCustomerRow {
  phone: string;
  name: string;
  visits: number;
  totalSpent: number;
  pendingBalance: number;
  lastVisitDate: string;
  lastVisitTime: string;
  lastServices: string;
}

export default function BarberCustomersPage() {
  const [customers, setCustomers] = useState<BarberCustomerRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/barber/dashboard", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.customers) setCustomers(json.customers);
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.lastServices.toLowerCase().includes(q)
    );
  }, [customers, search]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[#141416]">My Customers</h1>
        <span className="rounded-full bg-[#141416] px-3.5 py-1.5 text-xs font-bold text-white">
          {customers.length}
        </span>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A8D93]" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search customer or mobile"
          className="w-full rounded-full bg-white py-3 pl-10 pr-4 text-xs text-[#141416] placeholder:text-[#8A8D93] shadow-sm focus:outline-none"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-xs text-[#6C6F75]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#FF7426]" />
          Loading...
        </div>
      ) : filtered.length === 0 ? (
        <div className="soft-card rounded-[26px] p-10 text-center">
          <Users className="mx-auto h-9 w-9 text-[#C4C6CC]" />
          <p className="mt-2 text-sm font-bold text-[#141416]">
            No Customers Yet
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((c) => (
            <div
              key={c.phone + c.name}
              className="soft-card flex items-center justify-between gap-3 rounded-[24px] p-4"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="truncate text-sm font-bold text-[#141416]">
                    {c.name}
                  </h3>
                  <span className="shrink-0 rounded-full bg-[#F6F6F7] px-2.5 py-0.5 text-[10px] font-bold text-[#5A5D64]">
                    {c.visits} visit{c.visits === 1 ? "" : "s"}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#8A8D93]">{c.phone}</p>
                <p className="mt-1 truncate text-[11px] text-[#5A5D64]">
                  {c.lastServices} · {formatDisplayDate(c.lastVisitDate)}
                </p>
              </div>

              <div className="flex shrink-0 flex-col items-end gap-2">
                <div className="text-right">
                  <p className="text-sm font-bold text-[#141416]">
                    {formatINR(c.totalSpent)}
                  </p>
                  {c.pendingBalance > 0 && (
                    <p className="text-[10px] font-bold text-[#FF7426]">
                      Due {formatINR(c.pendingBalance)}
                    </p>
                  )}
                </div>

                <div className="flex gap-1.5">
                  <a
                    href={`tel:${c.phone}`}
                    aria-label="Call"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F6F6F7] text-[#141416]"
                  >
                    <Phone className="h-3.5 w-3.5" />
                  </a>
                  <a
                    href={`https://wa.me/${c.phone.replace(/[^\d]/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="WhatsApp"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-[#25D366]/15 text-[#199E49]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
