export function timeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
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
