import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

function formatDateOffset(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateWithOffset(daysOffset: number, hour = 12): Date {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  d.setHours(hour, 15, 0, 0);
  return d;
}

async function main() {
  console.log("Seeding Blade & Crown database...");

  // 1. Default Shop Owner Admin
  const passwordHash = await bcrypt.hash("admin123", 10);
  await prisma.owner.upsert({
    where: { email: "owner@bladeandcrown.in" },
    update: {},
    create: {
      email: "owner@bladeandcrown.in",
      passwordHash,
      name: "Vikram Malhotra",
      phone: "+919876543210",
    },
  });

  // 2. Shop Settings
  await prisma.shopSettings.upsert({
    where: { id: "default" },
    update: {},
    create: {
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
    },
  });

  // 3. Barbers & per-barber pricing + individual barber login credentials
  const barberDefaultPasswordHash = await bcrypt.hash("barber123", 10);
  const existingBarbers = await prisma.barber.count();
  if (existingBarbers === 0) {
    const arjun = await prisma.barber.create({
      data: {
        name: "Arjun Verma",
        role: "Master Barber & Founder Stylist",
        specialty: "Skin Fades, Razor Lineups & Beard Architecture",
        experienceYrs: 8,
        bio: "Trained in classic scissor craft and modern tapered fades. Known for razor-sharp contours and zero-rush consultations.",
        photoUrl: "/images/barber-arjun.jpg",
        basePrice: 450,
        rating: 4.9,
        isAvailable: true,
        phone: "+919811122334",
        loginEmail: "arjun@bladeandcrown.in",
        passwordHash: barberDefaultPasswordHash,
        services: {
          create: [
            { name: "Signature Haircut", price: 450, durationMin: 40, description: "Consultation, precision cut, wash & matte styling" },
            { name: "Beard Sculpt & Hot Towel", price: 280, durationMin: 25, description: "Straight-razor edging, steam towel & beard oil" },
            { name: "Executive Cut + Beard Combo", price: 650, durationMin: 60, description: "Complete haircut, beard architecture & scalp refresh" },
            { name: "Charcoal Detox Facial", price: 550, durationMin: 35, description: "Deep pore cleansing & cooling massage" },
          ],
        },
      },
    });

    const kabir = await prisma.barber.create({
      data: {
        name: "Kabir Shaikh",
        role: "Senior Fade Specialist",
        specialty: "Drop Fades, Textured Crops & Hair Styling",
        experienceYrs: 5,
        bio: "Specializes in contemporary textured crops, burst fades, and effortless modern volume.",
        photoUrl: "/images/barber-kabir.jpg",
        basePrice: 350,
        rating: 4.8,
        isAvailable: true,
        phone: "+919822233445",
        loginEmail: "kabir@bladeandcrown.in",
        passwordHash: barberDefaultPasswordHash,
        services: {
          create: [
            { name: "Precision Fade Haircut", price: 350, durationMin: 35, description: "Mid, low, or drop skin fade with crisp neckline" },
            { name: "Beard Trim & Lineup", price: 200, durationMin: 20, description: "Clean symmetry trim and razor finish" },
            { name: "Fade + Beard Express Combo", price: 500, durationMin: 50, description: "Signature fade paired with sharp beard lineup" },
            { name: "Hair Wash & Blowout Styling", price: 250, durationMin: 20, description: "Invigorating wash & matte clay finish" },
          ],
        },
      },
    });

    const rohan = await prisma.barber.create({
      data: {
        name: "Rohan Nair",
        role: "Classic Grooming Artisan",
        specialty: "Scissor Cuts, Royal Shaves & Head Massage",
        experienceYrs: 10,
        bio: "Old-school hospitality meets modern precision. Unmatched straight-razor shaves and relaxing scalp therapy.",
        photoUrl: "/images/barber-rohan.jpg",
        basePrice: 400,
        rating: 4.9,
        isAvailable: true,
        phone: "+919833344556",
        loginEmail: "rohan@bladeandcrown.in",
        passwordHash: barberDefaultPasswordHash,
        services: {
          create: [
            { name: "Classic Scissor Haircut", price: 400, durationMin: 40, description: "Tailored scissor work for medium to long styles" },
            { name: "Royal Hot-Towel Shave", price: 320, durationMin: 30, description: "Triple hot towel, rich lather & soothing balm" },
            { name: "Heritage Cut + Royal Shave", price: 680, durationMin: 65, description: "Our flagship grooming ritual from start to finish" },
            { name: "Aromatic Champi Head Massage", price: 300, durationMin: 25, description: "Warm botanical oil scalp & shoulder therapy" },
          ],
        },
      },
    });

    // 4. Seed realistic bookings across today, this week, and past 4 months for rich Daily / Weekly / Monthly analytics
    const sampleBookings = [
      // Today
      {
        bookingCode: "BC-1041",
        barberId: arjun.id,
        customerName: "Aarav Deshmukh",
        customerPhone: "+919845011221",
        services: [{ name: "Executive Cut + Beard Combo", price: 650, durationMin: 60 }],
        appointmentDate: formatDateOffset(0),
        appointmentTime: "10:00",
        status: "COMPLETED",
        totalAmount: 650,
        paidAmount: 650,
        paymentType: "FULL",
        paymentStatus: "FULL_PAID",
        paymentMode: "UPI",
        dayOffset: 0,
        hour: 10,
      },
      {
        bookingCode: "BC-1042",
        barberId: kabir.id,
        customerName: "Siddharth Menon",
        customerPhone: "+919845011222",
        services: [{ name: "Fade + Beard Express Combo", price: 500, durationMin: 50 }],
        appointmentDate: formatDateOffset(0),
        appointmentTime: "11:30",
        status: "CONFIRMED",
        totalAmount: 500,
        paidAmount: 150,
        paymentType: "PARTIAL",
        paymentStatus: "PARTIAL_PAID",
        paymentMode: "UPI",
        dayOffset: 0,
        hour: 11,
      },
      {
        bookingCode: "BC-1043",
        barberId: rohan.id,
        customerName: "Karan Johar",
        customerPhone: "+919845011223",
        services: [{ name: "Heritage Cut + Royal Shave", price: 680, durationMin: 65 }],
        appointmentDate: formatDateOffset(0),
        appointmentTime: "13:00",
        status: "COMPLETED",
        totalAmount: 680,
        paidAmount: 680,
        paymentType: "FULL",
        paymentStatus: "FULL_PAID",
        paymentMode: "CARD",
        dayOffset: 0,
        hour: 13,
      },
      {
        bookingCode: "BC-1044",
        barberId: arjun.id,
        customerName: "Devansh Patel",
        customerPhone: "+919845011224",
        services: [{ name: "Signature Haircut", price: 450, durationMin: 40 }],
        appointmentDate: formatDateOffset(0),
        appointmentTime: "16:30",
        status: "CONFIRMED",
        totalAmount: 450,
        paidAmount: 200,
        paymentType: "PARTIAL",
        paymentStatus: "PARTIAL_PAID",
        paymentMode: "CASH",
        dayOffset: 0,
        hour: 14,
      },
      // Yesterday & earlier this week
      {
        bookingCode: "BC-1038",
        barberId: arjun.id,
        customerName: "Rishabh Kulkarni",
        customerPhone: "+919845011225",
        services: [{ name: "Executive Cut + Beard Combo", price: 650, durationMin: 60 }],
        appointmentDate: formatDateOffset(-1),
        appointmentTime: "11:00",
        status: "COMPLETED",
        totalAmount: 650,
        paidAmount: 650,
        paymentType: "FULL",
        paymentStatus: "FULL_PAID",
        paymentMode: "UPI",
        dayOffset: -1,
        hour: 11,
      },
      {
        bookingCode: "BC-1039",
        barberId: kabir.id,
        customerName: "Nikhil Rao",
        customerPhone: "+919845011226",
        services: [{ name: "Precision Fade Haircut", price: 350, durationMin: 35 }],
        appointmentDate: formatDateOffset(-1),
        appointmentTime: "15:00",
        status: "COMPLETED",
        totalAmount: 350,
        paidAmount: 350,
        paymentType: "FULL",
        paymentStatus: "FULL_PAID",
        paymentMode: "CASH",
        dayOffset: -1,
        hour: 15,
      },
      {
        bookingCode: "BC-1035",
        barberId: rohan.id,
        customerName: "Pranav Iyer",
        customerPhone: "+919845011227",
        services: [
          { name: "Classic Scissor Haircut", price: 400, durationMin: 40 },
          { name: "Aromatic Champi Head Massage", price: 300, durationMin: 25 },
        ],
        appointmentDate: formatDateOffset(-2),
        appointmentTime: "17:00",
        status: "COMPLETED",
        totalAmount: 700,
        paidAmount: 700,
        paymentType: "FULL",
        paymentStatus: "FULL_PAID",
        paymentMode: "CARD",
        dayOffset: -2,
        hour: 17,
      },
      {
        bookingCode: "BC-1032",
        barberId: kabir.id,
        customerName: "Varun Kapoor",
        customerPhone: "+919845011228",
        services: [{ name: "Fade + Beard Express Combo", price: 500, durationMin: 50 }],
        appointmentDate: formatDateOffset(-3),
        appointmentTime: "12:00",
        status: "COMPLETED",
        totalAmount: 500,
        paidAmount: 500,
        paymentType: "FULL",
        paymentStatus: "FULL_PAID",
        paymentMode: "UPI",
        dayOffset: -3,
        hour: 12,
      },
      {
        bookingCode: "BC-1029",
        barberId: arjun.id,
        customerName: "Manish Tiwari",
        customerPhone: "+919845011229",
        services: [
          { name: "Signature Haircut", price: 450, durationMin: 40 },
          { name: "Charcoal Detox Facial", price: 550, durationMin: 35 },
        ],
        appointmentDate: formatDateOffset(-5),
        appointmentTime: "18:00",
        status: "COMPLETED",
        totalAmount: 1000,
        paidAmount: 1000,
        paymentType: "FULL",
        paymentStatus: "FULL_PAID",
        paymentMode: "CARD",
        dayOffset: -5,
        hour: 18,
      },
      // Previous weeks (this month & past months)
      {
        bookingCode: "BC-1021",
        barberId: rohan.id,
        customerName: "Aditya Joshi",
        customerPhone: "+919845011230",
        services: [{ name: "Heritage Cut + Royal Shave", price: 680, durationMin: 65 }],
        appointmentDate: formatDateOffset(-9),
        appointmentTime: "14:00",
        status: "COMPLETED",
        totalAmount: 680,
        paidAmount: 680,
        paymentType: "FULL",
        paymentStatus: "FULL_PAID",
        paymentMode: "UPI",
        dayOffset: -9,
        hour: 14,
      },
      {
        bookingCode: "BC-1018",
        barberId: kabir.id,
        customerName: "Harshvardhan Singh",
        customerPhone: "+919845011231",
        services: [{ name: "Fade + Beard Express Combo", price: 500, durationMin: 50 }],
        appointmentDate: formatDateOffset(-14),
        appointmentTime: "16:00",
        status: "COMPLETED",
        totalAmount: 500,
        paidAmount: 500,
        paymentType: "FULL",
        paymentStatus: "FULL_PAID",
        paymentMode: "CASH",
        dayOffset: -14,
        hour: 16,
      },
      {
        bookingCode: "BC-1012",
        barberId: arjun.id,
        customerName: "Ankit Chatterjee",
        customerPhone: "+919845011232",
        services: [{ name: "Executive Cut + Beard Combo", price: 650, durationMin: 60 }],
        appointmentDate: formatDateOffset(-22),
        appointmentTime: "11:30",
        status: "COMPLETED",
        totalAmount: 650,
        paidAmount: 650,
        paymentType: "FULL",
        paymentStatus: "FULL_PAID",
        paymentMode: "UPI",
        dayOffset: -22,
        hour: 11,
      },
      {
        bookingCode: "BC-1008",
        barberId: rohan.id,
        customerName: "Saurabh Bansal",
        customerPhone: "+919845011233",
        services: [{ name: "Classic Scissor Haircut", price: 400, durationMin: 40 }],
        appointmentDate: formatDateOffset(-35),
        appointmentTime: "13:00",
        status: "COMPLETED",
        totalAmount: 400,
        paidAmount: 400,
        paymentType: "FULL",
        paymentStatus: "FULL_PAID",
        paymentMode: "CARD",
        dayOffset: -35,
        hour: 13,
      },
      {
        bookingCode: "BC-1004",
        barberId: arjun.id,
        customerName: "Yashwant Hegde",
        customerPhone: "+919845011234",
        services: [{ name: "Executive Cut + Beard Combo", price: 650, durationMin: 60 }],
        appointmentDate: formatDateOffset(-62),
        appointmentTime: "17:30",
        status: "COMPLETED",
        totalAmount: 650,
        paidAmount: 650,
        paymentType: "FULL",
        paymentStatus: "FULL_PAID",
        paymentMode: "UPI",
        dayOffset: -62,
        hour: 17,
      },
    ];

    for (const item of sampleBookings) {
      const createdAt = dateWithOffset(item.dayOffset, item.hour);
      const durationMin = item.services.reduce((acc, s) => acc + s.durationMin, 0);
      const booking = await prisma.booking.create({
        data: {
          bookingCode: item.bookingCode,
          barberId: item.barberId,
          customerName: item.customerName,
          customerPhone: item.customerPhone,
          servicesJson: JSON.stringify(item.services),
          appointmentDate: item.appointmentDate,
          appointmentTime: item.appointmentTime,
          durationMin,
          status: item.status,
          totalAmount: item.totalAmount,
          paidAmount: item.paidAmount,
          paymentType: item.paymentType,
          paymentStatus: item.paymentStatus,
          paymentMode: item.paymentMode,
          razorpayPaymentId: item.paymentMode === "CASH" ? "" : `pay_demo_${item.bookingCode.toLowerCase()}`,
          createdAt,
          transactions: item.paidAmount > 0
            ? {
                create: {
                  amount: item.paidAmount,
                  mode: item.paymentMode,
                  kind: item.paymentType === "PARTIAL" ? "PARTIAL_DEPOSIT" : "FULL",
                  referenceId: `TXN-${item.bookingCode}`,
                  paidAt: createdAt,
                },
              }
            : undefined,
        },
      });

      // Add a WhatsApp notification log entry for today's bookings (routed to assigned barber)
      if (item.dayOffset === 0) {
        const barberLookup =
          item.barberId === arjun.id
            ? { name: arjun.name, phone: arjun.phone }
            : item.barberId === kabir.id
            ? { name: kabir.name, phone: kabir.phone }
            : { name: rohan.name, phone: rohan.phone };
        const svcNames = item.services.map((s) => s.name).join(", ");
        const msg = `✂️ *New Booking for ${barberLookup.name} — Blade & Crown*\n\n👤 *Customer:* ${item.customerName} (${item.customerPhone})\n💈 *Barber:* ${barberLookup.name}\n📋 *Services:* ${svcNames}\n📅 *Date:* ${item.appointmentDate} at ${item.appointmentTime}\n💰 *Paid:* ₹${item.paidAmount} / ₹${item.totalAmount} (${item.paymentStatus.replace("_", " ")} · ${item.paymentMode})\n🔖 *Ticket:* ${item.bookingCode}`;
        const cleanDigits = barberLookup.phone.replace(/[^\d]/g, "");
        await prisma.whatsAppNotification.create({
          data: {
            bookingId: booking.id,
            recipientPhone: barberLookup.phone,
            recipientName: barberLookup.name,
            recipientRole: "BARBER",
            message: msg,
            provider: "DEMO_LOG",
            status: "SIMULATED",
            waMeUrl: `https://wa.me/${cleanDigits}?text=${encodeURIComponent(msg)}`,
            createdAt,
          },
        });
      }
    }
  }

  // Backfill default barber logins if barbers already existed before credentials were added
  const defaultLogins = [
    { name: "Arjun Verma", email: "arjun@bladeandcrown.in" },
    { name: "Kabir Shaikh", email: "kabir@bladeandcrown.in" },
    { name: "Rohan Nair", email: "rohan@bladeandcrown.in" },
  ];
  for (const dl of defaultLogins) {
    const existing = await prisma.barber.findFirst({
      where: { name: dl.name, loginEmail: null },
    });
    if (existing) {
      await prisma.barber.update({
        where: { id: existing.id },
        data: {
          loginEmail: dl.email,
          passwordHash: barberDefaultPasswordHash,
        },
      });
    }
  }

  console.log("Seed completed successfully!");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
