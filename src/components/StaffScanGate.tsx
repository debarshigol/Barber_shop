"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, KeyRound, Loader2, LogOut, Scissors } from "lucide-react";
import { QrScannerClient } from "./QrScannerClient";
import { CustomerBottomNav } from "./CustomerBottomNav";

interface StaffScanGateProps {
  initialScanner: { role: "OWNER" | "BARBER"; name: string } | null;
}

export function StaffScanGate({ initialScanner }: StaffScanGateProps) {
  const [scanner, setScanner] = useState(initialScanner);
  const [barberName, setBarberName] = useState("");
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handlePinSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin, barberName }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid PIN.");
        return;
      }
      setScanner(data.staff);
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/staff", { method: "DELETE" });
    setScanner(null);
    setPin("");
  }

  return (
    <div className="min-h-screen bg-[#F6F6F7] pb-28 md:pb-12">
      <div className="mx-auto max-w-lg px-4 pt-5">
        <header className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#141416] shadow-sm"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div>
              <h1 className="text-lg font-bold text-[#141416]">
                {scanner ? "Scan Customer QR" : "Barber Scanner"}
              </h1>
              {scanner && (
                <p className="text-xs text-[#8A8D93]">{scanner.name}</p>
              )}
            </div>
          </div>

          {scanner?.role === "BARBER" && (
            <button
              type="button"
              onClick={handleLogout}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-rose-500 shadow-sm"
              aria-label="Lock scanner"
            >
              <LogOut className="h-4.5 w-4.5" />
            </button>
          )}
        </header>

        {scanner ? (
          <QrScannerClient />
        ) : (
          <form
            onSubmit={handlePinSubmit}
            className="soft-card rounded-[28px] p-6 space-y-4"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FF7426]/12 text-[#FF7426]">
                <Scissors className="h-5 w-5" />
              </span>
              <h2 className="text-base font-bold text-[#141416]">
                Staff Access PIN
              </h2>
            </div>

            <input
              type="text"
              value={barberName}
              onChange={(e) => setBarberName(e.target.value)}
              placeholder="Your Name (e.g. Arjun)"
              className="w-full rounded-2xl bg-[#F6F6F7] px-4 py-3 text-sm text-[#141416] placeholder:text-[#8A8D93] focus:outline-none focus:ring-2 focus:ring-[#FF7426]/30"
            />

            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A8D93]" />
              <input
                type="password"
                inputMode="numeric"
                required
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Shop Staff PIN"
                className="w-full rounded-2xl bg-[#F6F6F7] py-3 pl-11 pr-4 text-sm font-bold tracking-widest text-[#141416] placeholder:tracking-normal placeholder:font-normal placeholder:text-[#8A8D93] focus:outline-none focus:ring-2 focus:ring-[#FF7426]/30"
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
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Unlock Scanner"}
            </button>

            <div className="flex items-center justify-between pt-1 text-xs text-[#8A8D93]">
              <button
                type="button"
                onClick={() => {
                  setBarberName("Arjun Verma");
                  setPin("1234");
                }}
                className="font-semibold text-[#FF7426]"
              >
                Demo PIN: 1234
              </button>
              <Link href="/admin/login" className="font-semibold text-[#141416]">
                Owner Login →
              </Link>
            </div>
          </form>
        )}
      </div>

      <CustomerBottomNav />
    </div>
  );
}
