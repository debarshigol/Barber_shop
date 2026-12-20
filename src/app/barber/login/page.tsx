"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Scissors, Mail, Lock, ArrowLeft, Loader2 } from "lucide-react";

const DEMO_BARBERS = [
  { label: "Arjun", email: "arjun@bladeandcrown.in" },
  { label: "Kabir", email: "kabir@bladeandcrown.in" },
  { label: "Rohan", email: "rohan@bladeandcrown.in" },
];

export default function BarberLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/barber", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid credentials.");
        return;
      }
      router.push("/barber");
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F6F7] px-4 py-10">
      <div className="w-full max-w-sm space-y-5">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#8A8D93] hover:text-[#141416]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>

        <div className="soft-card rounded-[30px] p-6 sm:p-7">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#141416]">
              <Scissors className="h-5 w-5 text-[#FF7426]" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#141416]">Barber Login</h1>
              <p className="text-xs text-[#8A8D93]">Schedule · Sales · QR</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-3.5">
            <div className="relative">
              <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A8D93]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Barber Email"
                className="w-full rounded-2xl bg-[#F6F6F7] py-3.5 pl-11 pr-4 text-sm text-[#141416] placeholder:text-[#8A8D93] focus:outline-none focus:ring-2 focus:ring-[#FF7426]/30"
              />
            </div>

            <div className="relative">
              <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A8D93]" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full rounded-2xl bg-[#F6F6F7] py-3.5 pl-11 pr-4 text-sm text-[#141416] placeholder:text-[#8A8D93] focus:outline-none focus:ring-2 focus:ring-[#FF7426]/30"
              />
            </div>

            {error && (
              <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-600">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center rounded-full bg-[#FF7426] py-3.5 text-sm font-bold text-white orange-glow hover:bg-[#EB6519] disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Sign In"}
            </button>
          </form>

          {/* Quick Demo Barber Fill */}
          <div className="mt-5 border-t border-black/6 pt-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-1.5">
                {DEMO_BARBERS.map((b) => (
                  <button
                    key={b.email}
                    type="button"
                    onClick={() => {
                      setEmail(b.email);
                      setPassword("barber123");
                      setError("");
                    }}
                    className="rounded-full bg-[#F6F6F7] px-3 py-1 text-[11px] font-bold text-[#141416] hover:bg-[#FF7426] hover:text-white"
                  >
                    {b.label}
                  </button>
                ))}
              </div>
              <Link
                href="/admin/login"
                className="text-xs font-semibold text-[#8A8D93] hover:text-[#141416]"
              >
                Owner →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
