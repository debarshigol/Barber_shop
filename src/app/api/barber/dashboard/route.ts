import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedBarber } from "@/lib/auth";
import { minutesToTime, timeToMinutes } from "@/lib/slots";

export const dynamic = "force-dynamic";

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
    const barber = await getAuthenticatedBarber();
    if (!barber) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const now = new Date();
    const todayISO = toISO(now);
    const selectedDate = searchParams.get("date") || todayISO;
    const range = (searchParams.get("range") || "weekly") as
      | "daily"
      | "weekly"
      | "monthly";

    const [allBookings, settings] = await Promise.all([
      prisma.booking.findMany({
        where: { barberId: barber.id },
        include: {
          transactions: { orderBy: { paidAt: "desc" } },
          barber: { select: { id: true, name: true, role: true, photoUrl: true } },
        },
        orderBy: [{ appointmentDate: "asc" }, { appointmentTime: "asc" }],
      }),
      prisma.shopSettings.findUnique({ where: { id: "default" } }),
    ]);

    const activeBookings = allBookings.filter((b) => b.status !== "CANCELLED");

    // 1. Selected Day Calendar Schedule (sorted sequentially by time)
    const dayBookings = allBookings
      .filter((b) => b.appointmentDate === selectedDate)
      .sort((a, b) => a.appointmentTime.localeCompare(b.appointmentTime))
      .map((b) => {
        const endMins = timeToMinutes(b.appointmentTime) + (b.durationMin || 30);
        return {
          ...b,
          endTime: minutesToTime(endMins),
          services: JSON.parse(b.servicesJson || "[]"),
        };
      });

    // 2. Date counts for calendar strip & monthly total
    const dateCounts: Record<string, number> = {};
    for (const b of activeBookings) {
      dateCounts[b.appointmentDate] = (dateCounts[b.appointmentDate] || 0) + 1;
    }

    // 3. Barber's Own Sales Analytics (Daily / Weekly / Monthly)
    let startISO = todayISO;
    let rangeLabel = "Today";
    if (range === "weekly") {
      startISO = toISO(addDays(now, -6));
      rangeLabel = "Last 7 Days";
    } else if (range === "monthly") {
      startISO = toISO(addDays(now, -29));
      rangeLabel = "Last 30 Days";
    }

    const periodBookings = activeBookings.filter(
      (b) => b.appointmentDate >= startISO && b.appointmentDate <= todayISO
    );

    const totalCustomers = periodBookings.length;
    const totalBilled = periodBookings.reduce((s, b) => s + b.totalAmount, 0);
    const totalSalesCollected = periodBookings.reduce((s, b) => s + b.paidAmount, 0);
    const pendingBalance = Math.max(0, totalBilled - totalSalesCollected);
    const fullPaidCount = periodBookings.filter((b) => b.paymentStatus === "FULL_PAID").length;
    const partialPaidCount = periodBookings.filter((b) => b.paymentStatus === "PARTIAL_PAID").length;
    const unpaidCount = periodBookings.filter((b) => b.paymentStatus === "UNPAID").length;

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

    const series: { key: string; label: string; customers: number; revenue: number }[] = [];
    if (range === "daily") {
      for (let i = 6; i >= 0; i--) {
        const d = addDays(now, -i);
        const iso = toISO(d);
        const dayList = activeBookings.filter((b) => b.appointmentDate === iso);
        series.push({
          key: iso,
          label: i === 0 ? "Today" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
          customers: dayList.length,
          revenue: dayList.reduce((s, b) => s + b.paidAmount, 0),
        });
      }
    } else if (range === "weekly") {
      for (let w = 5; w >= 0; w--) {
        const endD = addDays(now, -w * 7);
        const startD = addDays(endD, -6);
        const sISO = toISO(startD);
        const eISO = toISO(endD);
        const wkList = activeBookings.filter(
          (b) => b.appointmentDate >= sISO && b.appointmentDate <= eISO
        );
        series.push({
          key: `${sISO}_${eISO}`,
          label: w === 0 ? "This Wk" : startD.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
          customers: wkList.length,
          revenue: wkList.reduce((s, b) => s + b.paidAmount, 0),
        });
      }
    } else {
      for (let m = 5; m >= 0; m--) {
        const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
        const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        const mList = activeBookings.filter((b) => b.appointmentDate.startsWith(ym));
        series.push({
          key: ym,
          label: d.toLocaleDateString("en-IN", { month: "short" }),
          customers: mList.length,
          revenue: mList.reduce((s, b) => s + b.paidAmount, 0),
        });
      }
    }

    const todayList = activeBookings.filter((b) => b.appointmentDate === todayISO);
    const weekList = activeBookings.filter(
      (b) => b.appointmentDate >= toISO(addDays(now, -6)) && b.appointmentDate <= todayISO
    );
    const monthList = activeBookings.filter(
      (b) => b.appointmentDate >= toISO(addDays(now, -29)) && b.appointmentDate <= todayISO
    );

    // 4. Barber's Own Customer Directory
    const customerMap = new Map<
      string,
      {
        phone: string;
        name: string;
        visits: number;
        totalSpent: number;
        pendingBalance: number;
        lastVisitDate: string;
        lastVisitTime: string;
        lastServices: string;
      }
    >();

    const sortedDesc = [...activeBookings].sort((a, b) =>
      `${b.appointmentDate} ${b.appointmentTime}`.localeCompare(
        `${a.appointmentDate} ${a.appointmentTime}`
      )
    );

    for (const b of sortedDesc) {
      const digits = b.customerPhone.replace(/[^\d]/g, "");
      const key = digits.length > 10 ? digits.slice(-10) : digits || b.customerName;
      const svcs = (JSON.parse(b.servicesJson || "[]") as { name: string }[])
        .map((s) => s.name)
        .join(", ");
      const due = Math.max(0, b.totalAmount - b.paidAmount);
      const existing = customerMap.get(key);
      if (!existing) {
        customerMap.set(key, {
          phone: b.customerPhone,
          name: b.customerName,
          visits: 1,
          totalSpent: b.paidAmount,
          pendingBalance: due,
          lastVisitDate: b.appointmentDate,
          lastVisitTime: b.appointmentTime,
          lastServices: svcs,
        });
      } else {
        existing.visits += 1;
        existing.totalSpent += b.paidAmount;
        existing.pendingBalance += due;
      }
    }

    return NextResponse.json(
      {
        barber,
        shop: {
          shopName: settings?.shopName || "Blade & Crown",
          address: settings?.address || "",
          openTime: settings?.openTime || "09:00",
          closeTime: settings?.closeTime || "21:00",
          slotMinutes: settings?.slotMinutes || 30,
        },
        selectedDate,
        dayBookings,
        dateCounts,
        sales: {
          range,
          rangeLabel,
          totalCustomers,
          totalSalesCollected,
          pendingBalance,
          fullPaidCount,
          partialPaidCount,
          unpaidCount,
          horizons: {
            daily: {
              customers: todayList.length,
              sales: todayList.reduce((s, b) => s + b.paidAmount, 0),
            },
            weekly: {
              customers: weekList.length,
              sales: weekList.reduce((s, b) => s + b.paidAmount, 0),
            },
            monthly: {
              customers: monthList.length,
              sales: monthList.reduce((s, b) => s + b.paidAmount, 0),
            },
          },
          paymentModes,
          series,
        },
        customers: Array.from(customerMap.values()),
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err) {
    console.error("GET /api/barber/dashboard error:", err);
    return NextResponse.json(
      { error: "Failed to load barber dashboard." },
      { status: 500 }
    );
  }
}
