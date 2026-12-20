"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  Plus,
  QrCode,
  ShieldCheck,
  Scissors,
  SlidersHorizontal,
} from "lucide-react";
import type { BarberProfile, ShopSettingsData } from "@/types";
import { formatINR } from "@/lib/format";
import { BookingSheet } from "./BookingSheet";
import { CustomerBottomNav } from "./CustomerBottomNav";

interface CustomerHomeClientProps {
  initialBarbers: BarberProfile[];
  settings: ShopSettingsData;
}

const CATEGORIES = ["All", "Haircut", "Fade", "Beard", "Shave", "Facial"];

export function CustomerHomeClient({
  initialBarbers,
  settings: initialSettings,
}: CustomerHomeClientProps) {
  const [barbers, setBarbers] = useState<BarberProfile[]>(initialBarbers);
  const [settings, setSettings] = useState<ShopSettingsData>(initialSettings);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [bookingBarber, setBookingBarber] = useState<BarberProfile | null>(null);
  const [myBookingCount, setMyBookingCount] = useState(0);

  const refreshLatest = useCallback(async () => {
    try {
      const [bRes, sRes, mineRes] = await Promise.all([
        fetch("/api/barbers?all=true", { cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
        fetch("/api/bookings?mine=true", { cache: "no-store" }),
      ]);
      if (bRes.ok) {
        const bData = await bRes.json();
        if (Array.isArray(bData.barbers)) {
          const sorted = [...bData.barbers].sort(
            (a: BarberProfile, b: BarberProfile) =>
              Number(b.isAvailable) - Number(a.isAvailable)
          );
          setBarbers(sorted);
        }
      }
      if (sRes.ok) {
        const sData = await sRes.json();
        if (sData.settings) setSettings(sData.settings);
      }
      if (mineRes.ok) {
        const mData = await mineRes.json();
        setMyBookingCount(Array.isArray(mData.bookings) ? mData.bookings.length : 0);
      } else {
        setMyBookingCount(0);
      }
    } catch {
      // keep existing state on offline/network glitch
    }
  }, []);

  useEffect(() => {
    refreshLatest();
    const onFocus = () => refreshLatest();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refreshLatest]);

  const filteredBarbers = useMemo(() => {
    return barbers.filter((b) => {
      if (onlyAvailable && !b.isAvailable) return false;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        b.name.toLowerCase().includes(q) ||
        b.role.toLowerCase().includes(q) ||
        b.services.some((s) => s.name.toLowerCase().includes(q));

      const matchesCat =
        selectedCategory === "All" ||
        b.specialty.toLowerCase().includes(selectedCategory.toLowerCase()) ||
        b.services.some((s) =>
          s.name.toLowerCase().includes(selectedCategory.toLowerCase())
        );

      return matchesSearch && matchesCat;
    });
  }, [barbers, searchQuery, selectedCategory, onlyAvailable]);

  const featuredBarber =
    barbers.find((b) => b.isAvailable) || barbers[0];

  return (
    <div className="min-h-screen bg-[#F6F6F7] pb-28 md:pb-14">
      <div className="mx-auto max-w-5xl px-4 pt-5 sm:px-6">
        {/* Top Greeting Header */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#141416] text-white shadow-sm">
              <Scissors className="h-5 w-5 text-[#FF7426]" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#8A8D93]">Welcome to</p>
              <h1 className="text-base font-bold text-[#141416] leading-tight">
                {settings.shopName}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/bookings"
              className="hidden items-center gap-1.5 rounded-full bg-white px-4 py-2.5 text-xs font-semibold text-[#141416] shadow-sm hover:bg-[#EFEFF1] md:inline-flex"
            >
              <QrCode className="h-4 w-4 text-[#FF7426]" />
              Tickets
              {myBookingCount > 0 && (
                <span className="ml-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FF7426] px-1.5 text-[10px] font-bold text-white">
                  {myBookingCount}
                </span>
              )}
            </Link>
            <Link
              href="/barber"
              className="hidden items-center gap-1.5 rounded-full bg-white px-4 py-2.5 text-xs font-semibold text-[#141416] shadow-sm hover:bg-[#EFEFF1] md:inline-flex"
            >
              <Scissors className="h-4 w-4 text-[#FF7426]" />
              Barber
            </Link>
            <Link
              href="/admin"
              aria-label="Owner Login"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#141416] shadow-sm transition-colors hover:bg-[#141416] hover:text-white md:w-auto md:gap-1.5 md:px-4"
            >
              <ShieldCheck className="h-4.5 w-4.5 text-[#FF7426]" />
              <span className="hidden text-xs font-semibold md:inline">Owner</span>
            </Link>
          </div>
        </header>

        {/* Search Bar */}
        <div className="mt-5 flex items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-[#8A8D93]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Barber, Service"
              className="w-full rounded-full bg-white py-3.5 pl-11 pr-4 text-sm text-[#141416] placeholder:text-[#8A8D93] shadow-[0_4px_16px_rgba(0,0,0,0.03)] focus:outline-none focus:ring-2 focus:ring-[#FF7426]/30"
            />
          </div>
          <button
            type="button"
            onClick={() => setOnlyAvailable((v) => !v)}
            aria-label="Filter available"
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full shadow-[0_4px_16px_rgba(0,0,0,0.03)] transition-colors ${
              onlyAvailable
                ? "bg-[#FF7426] text-white"
                : "bg-white text-[#141416]"
            }`}
          >
            <SlidersHorizontal className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Promo Hero Banner (Matching Reference Screenshot) */}
        <section className="relative mt-5 overflow-hidden rounded-[28px] bg-[#141416] h-44 sm:h-56">
          <img
            src="/images/shop-hero.jpg"
            alt={settings.shopName}
            className="h-full w-full object-cover object-center opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#141416] via-[#141416]/75 to-transparent" />
          <div className="absolute inset-0 flex flex-col justify-center p-6 sm:p-8">
            <h2 className="max-w-[220px] text-2xl font-bold leading-tight text-white sm:max-w-xs sm:text-3xl">
              Book Your Next Haircut
            </h2>
            {featuredBarber && (
              <button
                type="button"
                onClick={() => setBookingBarber(featuredBarber)}
                className="mt-4 w-fit rounded-full bg-[#FF7426] px-6 py-2.5 text-xs font-bold text-white orange-glow transition-colors hover:bg-[#EB6519] sm:text-sm"
              >
                Book Now
              </button>
            )}
          </div>
        </section>

        {/* Category Section */}
        <section className="mt-6">
          <h3 className="text-base font-bold text-[#141416]">Category</h3>
          <div className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto pb-1">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`shrink-0 rounded-full px-5 py-2.5 text-xs font-semibold transition-all ${
                    active
                      ? "bg-[#FF7426] text-white orange-glow"
                      : "bg-white text-[#6C6F75] shadow-[0_2px_10px_rgba(0,0,0,0.03)] hover:text-[#141416]"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </section>

        {/* Barbers Grid (Matching Reference Screenshot Cards) */}
        <section className="mt-6">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#141416]">
              {selectedCategory === "All" ? "Barbers" : selectedCategory}
            </h3>
            {selectedCategory !== "All" && (
              <button
                type="button"
                onClick={() => setSelectedCategory("All")}
                className="text-xs font-medium text-[#8A8D93] hover:text-[#141416]"
              >
                See All
              </button>
            )}
          </div>

          {filteredBarbers.length === 0 ? (
            <div className="mt-4 rounded-3xl bg-white p-10 text-center text-sm text-[#8A8D93]">
              No barbers found.
            </div>
          ) : (
            <div className="mt-3.5 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4 sm:gap-5">
              {filteredBarbers.map((barber) => (
                <article
                  key={barber.id}
                  onClick={() => barber.isAvailable && setBookingBarber(barber)}
                  className={`soft-card group flex flex-col rounded-[24px] p-2.5 transition-transform ${
                    barber.isAvailable
                      ? "cursor-pointer hover:-translate-y-0.5"
                      : "opacity-60"
                  }`}
                >
                  <div className="relative aspect-[4/3.6] overflow-hidden rounded-[18px] bg-[#ECECEE]">
                    <img
                      src={barber.photoUrl}
                      alt={barber.name}
                      className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                    />
                    {!barber.isAvailable && (
                      <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                        Off Duty
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex items-end justify-between gap-2 px-1 pb-1">
                    <div className="min-w-0">
                      <h4 className="truncate text-sm font-semibold text-[#141416]">
                        {barber.name}
                      </h4>
                      <p className="mt-0.5 text-sm font-bold text-[#141416]">
                        {formatINR(barber.basePrice)}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={!barber.isAvailable}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (barber.isAvailable) setBookingBarber(barber);
                      }}
                      aria-label={`Book ${barber.name}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FF7426] text-white transition-colors hover:bg-[#EB6519] disabled:bg-[#D4D6DC]"
                    >
                      <Plus className="h-4.5 w-4.5 stroke-[2.5]" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {bookingBarber && (
        <BookingSheet
          barber={bookingBarber}
          settings={settings}
          onClose={() => {
            setBookingBarber(null);
            refreshLatest();
          }}
        />
      )}

      <CustomerBottomNav />
    </div>
  );
}
