export interface SlotBlock {
  startTime: string; // "HH:mm"
  endTime: string;   // "HH:mm"
  slotCount: number; // number of slots distributed evenly in [startTime, endTime)
}

export interface BarberSlotSchedule {
  blocks: SlotBlock[];
  customTimes?: string[];
  disabledTimes?: string[];
}

export function timeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(mins: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(mins)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function generateTimeSlots(
  openTime = "09:00",
  closeTime = "21:00",
  intervalMinutes = 30
): string[] {
  const start = timeToMinutes(openTime);
  const end = timeToMinutes(closeTime);
  const slots: string[] = [];
  for (let t = start; t < end; t += intervalMinutes) {
    slots.push(minutesToTime(t));
  }
  return slots;
}

/**
 * Generates evenly distributed slots from shift blocks + customTimes minus disabledTimes.
 * Example: 10:00 - 13:00 with 5 slots -> 10:00, 10:36, 11:12, 11:48, 12:24
 * Example: 15:00 - 19:00 with 8 slots -> 15:00, 15:30, 16:00, 16:30, 17:00, 17:30, 18:00, 18:30
 */
export function generateSlotsFromBlocks(blocks: SlotBlock[]): string[] {
  const set = new Set<string>();
  for (const block of blocks) {
    const start = timeToMinutes(block.startTime);
    const end = timeToMinutes(block.endTime);
    const count = Math.max(1, Math.min(48, Math.floor(block.slotCount || 1)));
    if (end <= start) continue;

    const span = end - start;
    const step = span / count;
    for (let i = 0; i < count; i++) {
      const slotMin = Math.floor(start + i * step);
      if (slotMin < end) {
        set.add(minutesToTime(slotMin));
      }
    }
  }
  return Array.from(set).sort();
}

export function resolveScheduleTimes(schedule: BarberSlotSchedule): string[] {
  const set = new Set<string>(generateSlotsFromBlocks(schedule.blocks || []));
  for (const t of schedule.customTimes || []) {
    if (/^\d{2}:\d{2}$/.test(t)) set.add(t);
  }
  const disabled = new Set(schedule.disabledTimes || []);
  return Array.from(set)
    .filter((t) => !disabled.has(t))
    .sort();
}

export function parseBarberSlotSchedule(raw?: string | null): BarberSlotSchedule | null {
  if (!raw || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.blocks)) {
      return {
        blocks: parsed.blocks,
        customTimes: Array.isArray(parsed.customTimes) ? parsed.customTimes : [],
        disabledTimes: Array.isArray(parsed.disabledTimes) ? parsed.disabledTimes : [],
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function buildShopDefaultSchedule(
  openTime = "09:00",
  closeTime = "21:00",
  slotMinutes = 30
): BarberSlotSchedule {
  const start = timeToMinutes(openTime);
  const end = timeToMinutes(closeTime);
  const count = Math.max(1, Math.floor((end - start) / Math.max(15, slotMinutes)));
  return {
    blocks: [{ startTime: openTime, endTime: closeTime, slotCount: count }],
    customTimes: [],
    disabledTimes: [],
  };
}

/**
 * Checks whether a candidate slot time overlaps with any active booking.
 * Works cleanly for both fixed-interval and custom barber slot timings.
 */
export function isTimeBooked(
  slotTime: string,
  existingBookings: { appointmentTime: string; durationMin: number; status: string }[]
): boolean {
  const slotMin = timeToMinutes(slotTime);
  for (const b of existingBookings) {
    if (b.status === "CANCELLED") continue;
    const bStart = timeToMinutes(b.appointmentTime);
    const bEnd = bStart + Math.max(15, b.durationMin || 30);
    if (slotMin === bStart || (slotMin > bStart && slotMin < bEnd)) {
      return true;
    }
  }
  return false;
}

export function getBookedSlotSet(
  existingBookings: { appointmentTime: string; durationMin: number; status: string }[],
  intervalMinutes = 30
): Set<string> {
  const booked = new Set<string>();
  for (const b of existingBookings) {
    if (b.status === "CANCELLED") continue;
    const start = timeToMinutes(b.appointmentTime);
    const blocks = Math.max(1, Math.ceil((b.durationMin || 30) / intervalMinutes));
    for (let i = 0; i < blocks; i++) {
      booked.add(minutesToTime(start + i * intervalMinutes));
    }
  }
  return booked;
}

/**
 * Checks whether a given date ("YYYY-MM-DD") and time ("HH:mm") is already in the past
 * relative to the caller's timezone offset (Date.prototype.getTimezoneOffset(), default IST -330).
 */
export function isSlotInPast(
  appointmentDate: string,
  appointmentTime: string,
  tzOffsetMinutes = -330
): boolean {
  const nowUtcMs = Date.now();
  const localNow = new Date(nowUtcMs - tzOffsetMinutes * 60 * 1000);
  const localYear = localNow.getUTCFullYear();
  const localMonth = String(localNow.getUTCMonth() + 1).padStart(2, "0");
  const localDay = String(localNow.getUTCDate()).padStart(2, "0");
  const localTodayISO = `${localYear}-${localMonth}-${localDay}`;

  if (appointmentDate < localTodayISO) return true;
  if (appointmentDate > localTodayISO) return false;

  const currentLocalMinutes =
    localNow.getUTCHours() * 60 + localNow.getUTCMinutes();
  return timeToMinutes(appointmentTime) <= currentLocalMinutes;
}
