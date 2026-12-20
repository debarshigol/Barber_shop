"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  CalendarClock,
  ScanLine,
  Users,
  MessageCircle,
  LogOut,
  Scissors,
  ExternalLink,
} from "lucide-react";

interface AdminShellProps {
  owner: {
    id: string;
    name: string;
    email: string;
  };
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard", shortLabel: "Stats", icon: LayoutDashboard },
  { href: "/admin/bookings", label: "Bookings", shortLabel: "Bookings", icon: CalendarClock },
  { href: "/admin/scan", label: "Scan QR", shortLabel: "Scan", icon: ScanLine },
  { href: "/admin/barbers", label: "Barbers", shortLabel: "Barbers", icon: Users },
  { href: "/admin/settings", label: "WhatsApp", shortLabel: "Settings", icon: MessageCircle },
];

export function AdminShell({ owner, children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#F6F6F7] text-[#141416] md:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col justify-between border-r border-black/6 bg-white p-5 md:flex">
        <div>
          <Link href="/admin" className="flex items-center gap-2.5 px-1">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#141416]">
              <Scissors className="h-4.5 w-4.5 text-[#FF7426]" />
            </div>
            <span className="text-base font-bold text-[#141416]">
              Blade & Crown
            </span>
          </Link>

          <nav className="mt-7 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/admin"
                  ? pathname === "/admin"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-full px-4 py-3 text-xs font-semibold transition-all ${
                    active
                      ? "bg-[#FF7426] text-white orange-glow"
                      : "text-[#6C6F75] hover:bg-[#F6F6F7] hover:text-[#141416]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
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
            Customer App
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

      {/* Main Area */}
      <div className="flex-1 pb-28 md:pb-8">
        {/* Mobile Top Bar */}
        <header className="flex items-center justify-between px-4 pt-5 pb-2 md:hidden">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#141416]">
              <Scissors className="h-4.5 w-4.5 text-[#FF7426]" />
            </div>
            <div>
              <p className="text-[11px] text-[#8A8D93]">{owner.name}</p>
              <p className="text-sm font-bold text-[#141416]">Owner Console</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-[#141416] shadow-sm"
            >
              Shop
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-rose-500 shadow-sm"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-4 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      {/* Floating Dark Pill Mobile Bottom Nav (Matching Reference Screenshot) */}
      <nav className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 md:hidden">
        <div className="flex items-center justify-between rounded-full bg-[#141416] p-1.5 shadow-[0_14px_34px_rgba(20,20,22,0.32)]">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);

            if (active) {
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center gap-1.5 rounded-full bg-white py-1.5 pl-1.5 pr-3.5 text-xs font-bold text-[#141416]"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FF7426] text-white">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span>{item.shortLabel}</span>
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
