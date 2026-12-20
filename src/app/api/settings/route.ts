import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedOwner } from "@/lib/auth";

export const dynamic = "force-dynamic";

const updateSettingsSchema = z.object({
  shopName: z.string().min(2).max(100).optional(),
  tagline: z.string().max(160).optional(),
  address: z.string().max(200).optional(),
  ownerWhatsapp: z.string().min(8).max(20).optional(),
  notifyOwnerCopy: z.boolean().optional(),
  staffPin: z.string().min(4).max(12).optional(),
  openTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  closeTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  slotMinutes: z.coerce.number().int().min(15).max(120).optional(),
  partialDepositPercent: z.coerce.number().int().min(10).max(90).optional(),
});

export async function GET() {
  try {
    const [settings, owner] = await Promise.all([
      prisma.shopSettings.findUnique({ where: { id: "default" } }),
      getAuthenticatedOwner(),
    ]);

    const current = settings || {
      id: "default",
      shopName: "Blade & Crown",
      tagline: "Bespoke Men's Grooming & Barber Lounge",
      address: "14 Indiranagar 100ft Road, Bengaluru",
      ownerWhatsapp: "+919876543210",
      openTime: "09:00",
      closeTime: "21:00",
      slotMinutes: 30,
      partialDepositPercent: 30,
      currency: "INR",
    };

    const whatsappProviderMode = process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_ACCESS_TOKEN
      ? "META_CLOUD"
      : process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN
      ? "TWILIO"
      : "HYBRID_DEMO";

    return NextResponse.json({
      settings: owner
        ? current
        : {
            shopName: current.shopName,
            tagline: current.tagline,
            address: current.address,
            openTime: current.openTime,
            closeTime: current.closeTime,
            slotMinutes: current.slotMinutes,
            partialDepositPercent: current.partialDepositPercent,
            currency: current.currency,
          },
      whatsappProviderMode,
    });
  } catch (err) {
    console.error("GET /api/settings error:", err);
    return NextResponse.json({ error: "Failed to load settings." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const owner = await getAuthenticatedOwner();
    if (!owner) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = updateSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid settings", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const settings = await prisma.shopSettings.upsert({
      where: { id: "default" },
      update: parsed.data,
      create: {
        id: "default",
        ...parsed.data,
      },
    });

    revalidatePath("/");
    revalidatePath("/admin");
    revalidatePath("/admin/settings");

    return NextResponse.json({ settings });
  } catch (err) {
    console.error("PATCH /api/settings error:", err);
    return NextResponse.json({ error: "Failed to update settings." }, { status: 500 });
  }
}
