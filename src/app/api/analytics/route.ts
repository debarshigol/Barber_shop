import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedOwner } from "@/lib/auth";

function toISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDays(base: Date, delta: number): Date {
  const d = new Date(base);
  d.setDate(d.getDate() + delta);
  return d;
}

export async function GET(request: Request) {
  try {
    const owner = await getAuthenticatedOwner();
    if (!owner) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const range = (searchParams.get("range") || "weekly") as
      | "daily"
      | "weekly"
      | "monthly";

    const now = new Date();
    const todayISO = toISO(now);

    let startISO = todayISO;
    let rangeLabel = "Today";
    if (range === "weekly") {
      startISO = toISO(addDays(now, -6));
      rangeLabel = "Last 7 Days";
    } else if (range === "monthly") {
      startISO = toISO(addDays(now, -29));
      rangeLabel = "Last 30 Days";
    }

    // Fetch all bookings (with barbers & transactions) for accurate period + trend computation
    const [allBookings, barbers, whatsappCount] = await Promise.all([
      prisma.booking.findMany({
        include: {
          barber: { select: { id: true, name: true, photoUrl: true, role: true } },
          transactions: true,
        },
        orderBy: [{ appointmentDate: "desc" }, { appointmentTime: "desc" }],
      }),
      prisma.barber.findMany({
        select: { id: true, name: true, photoUrl: true, role: true, isAvailable: true },
      }),
      prisma.whatsAppNotification.count(),
    ]);

    const activeBookings = allBookings.filter((b) => b.status !== "CANCELLED");

    // Period filtered bookings (for KPI cards & payment mode split)
    const periodBookings = activeBookings.filter(
      (b) => b.appointmentDate >= startISO && b.appointmentDate <= todayISO
    );

    const totalCustomers = periodBookings.length;
    const completedVisits = periodBookings.filter((b) => b.status === "COMPLETED").length;
    const upcomingVisits = periodBookings.filter((b) => b.status === "CONFIRMED").length;
    const totalBilled = periodBookings.reduce((s, b) => s + b.totalAmount, 0);
    const totalSalesCollected = periodBookings.reduce((s, b) => s + b.paidAmount, 0);
    const pendingBalance = Math.max(0, totalBilled - totalSalesCollected);
    const fullPaidCount = periodBookings.filter((b) => b.paymentStatus === "FULL_PAID").length;
    const partialPaidCount = periodBookings.filter((b) => b.paymentStatus === "PARTIAL_PAID").length;
    const unpaidCount = periodBookings.filter((b) => b.paymentStatus === "UNPAID").length;
    const avgTicketSize =
      totalCustomers > 0 ? Math.round(totalBilled / totalCustomers) : 0;

    // Payment Mode breakdown from transactions of period bookings
    const modeMap: Record<string, { amount: number; count: number }> = {
      UPI: { amount: 0, count: 0 },
      CARD: { amount: 0, count: 0 },
      CASH: { amount: 0, count: 0 },
    };

    for (const b of periodBookings) {
      if (b.transactions.length > 0) {
        for (const t of b.transactions) {
          const key = modeMap[t.mode] ? t.mode : "CASH";
          modeMap[key].amount += t.amount;
          modeMap[key].count += 1;
        }
      } else if (b.paidAmount > 0) {
        const key = modeMap[b.paymentMode] ? b.paymentMode : "CASH";
        modeMap[key].amount += b.paidAmount;
        modeMap[key].count += 1;
      }
    }

    const paymentModes = (["UPI", "CARD", "CASH"] as const).map((mode) => ({
      mode,
      amount: modeMap[mode].amount,
      count: modeMap[mode].count,
      percentage:
        totalSalesCollected > 0
          ? Math.round((modeMap[mode].amount / totalSalesCollected) * 100)
          : 0,
    }));

    // Time-series chart data
    const series: { label: string; key: string; customers: number; revenue: number }[] = [];

    if (range === "daily") {
      // Last 10 days daily breakdown
      for (let i = 9; i >= 0; i--) {
        const d = addDays(now, -i);
        const iso = toISO(d);
        const dayBookings = activeBookings.filter((b) => b.appointmentDate === iso);
        series.push({
          key: iso,
          label:
            i === 0
              ? "Today"
              : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
          customers: dayBookings.length,
          revenue: dayBookings.reduce((s, b) => s + b.paidAmount, 0),
        });
      }
    } else if (range === "weekly") {
      // Last 6 weeks
      for (let w = 5; w >= 0; w--) {
        const endD = addDays(now, -w * 7);
        const startD = addDays(endD, -6);
        const sISO = toISO(startD);
        const eISO = toISO(endD);
        const weekBookings = activeBookings.filter(
          (b) => b.appointmentDate >= sISO && b.appointmentDate <= eISO
        );
        series.push({
          key: `${sISO}_${eISO}`,
          label:
            w === 0
              ? "This Wk"
              : `${startD.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`,
          customers: weekBookings.length,
          revenue: weekBookings.reduce((s, b) => s + b.paidAmount, 0),
        });
      }
    } else {
      // Last 6 calendar months
      for (let m = 5; m >= 0; m--) {
        const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
        const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        const monthBookings = activeBookings.filter((b) =>
          b.appointmentDate.startsWith(ym)
        );
        series.push({
          key: ym,
          label: d.toLocaleDateString("en-IN", { month: "short" }),
          customers: monthBookings.length,
          revenue: monthBookings.reduce((s, b) => s + b.paidAmount, 0),
        });
      }
    }

    // Barber performance for the selected range
    const barberPerformance = barbers.map((barber) => {
      const bBookings = periodBookings.filter((b) => b.barberId === barber.id);
      const revenue = bBookings.reduce((s, b) => s + b.paidAmount, 0);
      const billed = bBookings.reduce((s, b) => s + b.totalAmount, 0);
      return {
        id: barber.id,
        name: barber.name,
        role: barber.role,
        photoUrl: barber.photoUrl,
        isAvailable: barber.isAvailable,
        bookings: bBookings.length,
        revenue,
        pending: Math.max(0, billed - revenue),
      };
    }).sort((a, b) => b.revenue - a.revenue);

    // Quick overview across all three horizons (Daily / Weekly / Monthly)
    const todayBookings = activeBookings.filter((b) => b.appointmentDate === todayISO);
    const weekStartISO = toISO(addDays(now, -6));
    const weekBookings = activeBookings.filter(
      (b) => b.appointmentDate >= weekStartISO && b.appointmentDate <= todayISO
    );
    const monthStartISO = toISO(addDays(now, -29));
    const monthBookings = activeBookings.filter(
      (b) => b.appointmentDate >= monthStartISO && b.appointmentDate <= todayISO
    );

    const recentBookings = allBookings.slice(0, 6).map((b) => ({
      id: b.id,
      bookingCode: b.bookingCode,
      customerName: b.customerName,
      customerPhone: b.customerPhone,
      barberName: b.barber.name,
      appointmentDate: b.appointmentDate,
      appointmentTime: b.appointmentTime,
      status: b.status,
      totalAmount: b.totalAmount,
      paidAmount: b.paidAmount,
      paymentStatus: b.paymentStatus,
      paymentMode: b.paymentMode,
      services: JSON.parse(b.servicesJson || "[]"),
    }));

    return NextResponse.json({
      range,
      rangeLabel,
      summary: {
        totalCustomers,
        completedVisits,
        upcomingVisits,
        totalSalesCollected,
        totalBilled,
        pendingBalance,
        fullPaidCount,
        partialPaidCount,
        unpaidCount,
        avgTicketSize,
        whatsappNotificationsSent: whatsappCount,
      },
      horizons: {
        daily: {
          customers: todayBookings.length,
          sales: todayBookings.reduce((s, b) => s + b.paidAmount, 0),
        },
        weekly: {
          customers: weekBookings.length,
          sales: weekBookings.reduce((s, b) => s + b.paidAmount, 0),
        },
        monthly: {
          customers: monthBookings.length,
          sales: monthBookings.reduce((s, b) => s + b.paidAmount, 0),
        },
      },
      paymentModes,
      series,
      barberPerformance,
      recentBookings,
    });
  } catch (err) {
    console.error("GET /api/analytics error:", err);
    return NextResponse.json(
      { error: "Failed to load analytics." },
      { status: 500 }
    );
  }
}
