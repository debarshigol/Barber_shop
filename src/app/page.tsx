import { prisma } from "@/lib/prisma";
import { CustomerHomeClient } from "@/components/CustomerHomeClient";
import type { BarberProfile, ShopSettingsData } from "@/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function HomePage() {
  const [barbersRaw, settingsRaw] = await Promise.all([
    prisma.barber.findMany({
      include: {
        services: { orderBy: { price: "asc" } },
      },
      orderBy: [{ isAvailable: "desc" }, { createdAt: "asc" }],
    }),
    prisma.shopSettings.findUnique({ where: { id: "default" } }),
  ]);

  const barbers: BarberProfile[] = barbersRaw.map((b) => ({
    id: b.id,
    name: b.name,
    role: b.role,
    specialty: b.specialty,
    experienceYrs: b.experienceYrs,
    bio: b.bio,
    photoUrl: b.photoUrl,
    basePrice: b.basePrice,
    rating: b.rating,
    isAvailable: b.isAvailable,
    phone: b.phone,
    services: b.services.map((s) => ({
      id: s.id,
      barberId: s.barberId,
      name: s.name,
      price: s.price,
      durationMin: s.durationMin,
      description: s.description,
    })),
  }));

  const settings: ShopSettingsData = {
    shopName: settingsRaw?.shopName || "Blade & Crown",
    tagline: settingsRaw?.tagline || "Bespoke Men's Grooming & Barber Lounge",
    address: settingsRaw?.address || "14 Indiranagar 100ft Road, Bengaluru",
    openTime: settingsRaw?.openTime || "09:00",
    closeTime: settingsRaw?.closeTime || "21:00",
    slotMinutes: settingsRaw?.slotMinutes || 30,
    partialDepositPercent: settingsRaw?.partialDepositPercent || 30,
    currency: settingsRaw?.currency || "INR",
  };

  return <CustomerHomeClient initialBarbers={barbers} settings={settings} />;
}
