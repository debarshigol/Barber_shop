"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, QrCode, Scissors, ShieldCheck } from "lucide-react";

export function CustomerBottomNav() {
  const pathname = usePathname();

  const items = [
    { href: "/", label: "Home", icon: Home },
    { href: "/bookings", label: "Tickets", icon: QrCode },
    { href: "/barber", label: "Barber", icon: Scissors },
    { href: "/admin", label: "Owner", icon: ShieldCheck },
  ];

  return (
    <nav className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 md:hidden">
      <div className="flex items-center justify-between rounded-full bg-[#141416] p-1.5 shadow-[0_14px_34px_rgba(20,20,22,0.32)]">
        {items.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);

          if (active) {
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-4 text-xs font-semibold text-[#141416] transition-all"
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
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[#242428] text-[#B4B6BC] transition-colors hover:text-white"
            >
              <Icon className="h-4.5 w-4.5" />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
