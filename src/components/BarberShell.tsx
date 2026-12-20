"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDays,
  Clock,
  IndianRupee,
  Users,
  ScanLine,
  LogOut,
  ExternalLink,
} from "lucide-react";

interface BarberShellProps {
  barber: {
    id: string;
    name: string;
    role: string;
    photoUrl: string;
    loginEmail: string | null;
  };
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/barber", label: "Calendar", icon: CalendarDays },
  { href: "/barber/slots", label: "Slots", icon: Clock },
  { href: "/barber/sales", label: "Sales", icon: IndianRupee },
  { href: "/barber/customers", label: "Customers", icon: Users },
  { href: "/barber/scan", label: "Scan", icon: ScanLine },
];

export function BarberShell({ barber, children }: BarberShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/barber", { method: "DELETE" });
    router.push("/barber/login");
    router.refresh();
  }

  return (
    <div
      className="min-h-screen text-[#141416] md:flex"
      style={{
        background:
          "radial-gradient(circle at 82% 8%, rgba(226, 179, 86, 0.34) 0%, rgba(246, 241, 228, 0.72) 38%, #F4F5F7 72%)",
      }}
    >
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col justify-between border-r border-black/6 bg-white/85 backdrop-blur-md p-5 md:flex">
        <div>
          <div className="flex items-center gap-3 px-1">
            <img
              src={barber.photoUrl}
              alt={barber.name}
              className="h-11 w-11 rounded-full object-cover ring-2 ring-[#FF7426]/40"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#141416]">
                {barber.name}
              </p>
              <p className="truncate text-[11px] text-[#8A8D93]">
                {barber.role}
              </p>
            </div>
          </div>

          <nav className="mt-7 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/barber"
                  ? pathname === "/barber"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-full px-4 py-3 text-xs font-semibold transition-all ${
                    active
                      ? "bg-[#141416] text-white"
                      : "text-[#6C6F75] hover:bg-black/5 hover:text-[#141416]"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${active ? "text-[#FF7426]" : ""}`}
                  />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 border-t border-black/6 pt-4">
          <Link
            href="/"
            className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#F6F6F7] py-2.5 text-xs font-semibold text-[#141416] hover:bg-[#ECECEE]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Shop Home
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-1.5 rounded-full bg-rose-50 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-100"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 pb-28 md:pb-10">
        <main className="mx-auto max-w-4xl px-4 pt-5 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      {/* Floating Dark Pill Mobile Bottom Nav */}
      <nav className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 md:hidden">
        <div className="flex items-center justify-between rounded-full bg-[#141416] p-1.5 shadow-[0_14px_34px_rgba(20,20,22,0.32)]">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/barber"
                ? pathname === "/barber"
                : pathname.startsWith(item.href);

            if (active) {
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center gap-1.5 rounded-full bg-white py-1.5 pl-1.5 pr-4 text-xs font-bold text-[#141416]"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FF7426] text-white">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span>{item.label}</span>
                </Link>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#242428] text-[#B4B6BC] hover:text-white"
              >
                <Icon className="h-4 w-4" />
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
