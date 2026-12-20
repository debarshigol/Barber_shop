"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  X,
  Save,
  Clock,
  CheckCircle2,
  RotateCcw,
  Loader2,
  Calendar,
} from "lucide-react";
import {
  generateSlotsFromBlocks,
  type BarberSlotSchedule,
  type SlotBlock,
} from "@/lib/slots";
import { formatTime12h, getTodayISO, formatDisplayDate } from "@/lib/format";

interface OverrideSummary {
  date: string;
  isOff: boolean;
}

export default function BarberSlotsPage() {
  const todayISO = useMemo(() => getTodayISO(), []);
  const [scope, setScope] = useState<"DEFAULT" | "DATE">("DEFAULT");
  const [selectedDate, setSelectedDate] = useState(todayISO);

  const [blocks, setBlocks] = useState<SlotBlock[]>([
    { startTime: "10:00", endTime: "13:00", slotCount: 5 },
    { startTime: "15:00", endTime: "19:00", slotCount: 8 },
  ]);
  const [customTimes, setCustomTimes] = useState<string[]>([]);
  const [disabledTimes, setDisabledTimes] = useState<string[]>([]);
  const [isOff, setIsOff] = useState(false);
  const [hasDateOverride, setHasDateOverride] = useState(false);
  const [overrides, setOverrides] = useState<OverrideSummary[]>([]);

  const [newCustomTime, setNewCustomTime] = useState("19:30");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  const loadSchedule = useCallback(
    async (targetScope: "DEFAULT" | "DATE", targetDate: string) => {
      setLoading(true);
      setError("");
      try {
        const res = await fetch(
          `/api/barber/slots?date=${encodeURIComponent(targetDate)}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = await res.json();
        setOverrides(data.overrides || []);

        const defaultSch: BarberSlotSchedule = data.defaultSchedule;
        if (targetScope === "DEFAULT") {
          setBlocks(defaultSch.blocks || []);
          setCustomTimes(defaultSch.customTimes || []);
          setDisabledTimes(defaultSch.disabledTimes || []);
          setIsOff(false);
          setHasDateOverride(false);
        } else if (data.dateOverride) {
          const ovSch: BarberSlotSchedule = data.dateOverride.schedule;
          setBlocks(ovSch.blocks || []);
          setCustomTimes(ovSch.customTimes || []);
          setDisabledTimes(ovSch.disabledTimes || []);
          setIsOff(Boolean(data.dateOverride.isOff));
          setHasDateOverride(true);
        } else {
          // Initialize specific-date editor from barber's default schedule
          setBlocks(defaultSch.blocks || []);
          setCustomTimes(defaultSch.customTimes || []);
          setDisabledTimes(defaultSch.disabledTimes || []);
          setIsOff(false);
          setHasDateOverride(false);
        }
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    loadSchedule(scope, selectedDate);
  }, [scope, selectedDate, loadSchedule]);

  // All generated + custom times (before removing disabledTimes) so barber can toggle individual slots
  const allCandidateTimes = useMemo(() => {
    const set = new Set<string>(generateSlotsFromBlocks(blocks));
    for (const t of customTimes) {
      if (/^\d{2}:\d{2}$/.test(t)) set.add(t);
    }
    return Array.from(set).sort();
  }, [blocks, customTimes]);

  const activeSlotCount = useMemo(() => {
    if (isOff) return 0;
    const disabledSet = new Set(disabledTimes);
    return allCandidateTimes.filter((t) => !disabledSet.has(t)).length;
  }, [allCandidateTimes, disabledTimes, isOff]);

  function updateBlock(idx: number, field: keyof SlotBlock, value: string | number) {
    setBlocks((prev) =>
      prev.map((b, i) => (i === idx ? { ...b, [field]: value } : b))
    );
  }

  function addBlock() {
    setBlocks((prev) => [
      ...prev,
      { startTime: "15:00", endTime: "19:00", slotCount: 8 },
    ]);
  }

  function removeBlock(idx: number) {
    setBlocks((prev) => prev.filter((_, i) => i !== idx));
  }

  function addCustomTime() {
    if (!/^\d{2}:\d{2}$/.test(newCustomTime)) return;
    if (!customTimes.includes(newCustomTime)) {
      setCustomTimes((prev) => [...prev, newCustomTime].sort());
    }
    setDisabledTimes((prev) => prev.filter((t) => t !== newCustomTime));
  }

  function toggleSlotTime(time: string) {
    setDisabledTimes((prev) =>
      prev.includes(time) ? prev.filter((t) => t !== time) : [...prev, time]
    );
  }

  async function handleSave() {
    setError("");
    setToast("");
    setSaving(true);
    try {
      const res = await fetch("/api/barber/slots", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope,
          date: scope === "DATE" ? selectedDate : undefined,
          isOff: scope === "DATE" ? isOff : false,
          blocks: blocks.map((b) => ({
            startTime: b.startTime,
            endTime: b.endTime,
            slotCount: Math.max(1, Number(b.slotCount) || 1),
          })),
          customTimes,
          disabledTimes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save slots.");
        return;
      }
      setToast(scope === "DEFAULT" ? "Default slots saved" : `Saved for ${formatDisplayDate(selectedDate)}`);
      await loadSchedule(scope, selectedDate);
    } catch {
      setError("Network error.");
    } finally {
      setSaving(false);
    }
  }

  async function handleResetDate() {
    setSaving(true);
    setError("");
    setToast("");
    try {
      const res = await fetch(
        `/api/barber/slots?date=${encodeURIComponent(selectedDate)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setToast("Reset to default");
        await loadSchedule("DATE", selectedDate);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-[#141416]">My Slots</h1>
        {toast && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {toast}
          </span>
        )}
      </div>

      {/* Scope Switcher: Daily Default vs Specific Date */}
      <div className="inline-flex rounded-full bg-white p-1 shadow-sm">
        <button
          type="button"
          onClick={() => {
            setToast("");
            setScope("DEFAULT");
          }}
          className={`rounded-full px-5 py-2 text-xs font-bold transition-all ${
            scope === "DEFAULT"
              ? "bg-[#FF7426] text-white orange-glow"
              : "text-[#6C6F75] hover:text-[#141416]"
          }`}
        >
          Daily Default
        </button>
        <button
          type="button"
          onClick={() => {
            setToast("");
            setScope("DATE");
          }}
          className={`rounded-full px-5 py-2 text-xs font-bold transition-all ${
            scope === "DATE"
              ? "bg-[#FF7426] text-white orange-glow"
              : "text-[#6C6F75] hover:text-[#141416]"
          }`}
        >
          Specific Date
        </button>
      </div>

      {/* Date Picker Bar (for Specific Date overrides) */}
      {scope === "DATE" && (
        <div className="soft-card flex flex-wrap items-center justify-between gap-3 rounded-[24px] p-4">
          <div className="flex items-center gap-2.5">
            <Calendar className="h-4.5 w-4.5 text-[#FF7426]" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                setToast("");
                setSelectedDate(e.target.value);
              }}
              className="rounded-full bg-[#F6F6F7] px-3.5 py-2 text-xs font-bold text-[#141416] focus:outline-none"
            />
            {hasDateOverride && (
              <span className="rounded-full bg-[#FF7426]/12 px-2.5 py-1 text-[10px] font-bold text-[#FF7426]">
                Custom
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsOff((v) => !v)}
              className={`rounded-full px-3.5 py-2 text-xs font-bold transition-all ${
                isOff
                  ? "bg-rose-500 text-white"
                  : "bg-[#F6F6F7] text-[#141416]"
              }`}
            >
              {isOff ? "Day Off" : "Working"}
            </button>

            {hasDateOverride && (
              <button
                type="button"
                onClick={handleResetDate}
                disabled={saving}
                className="inline-flex items-center gap-1 rounded-full bg-[#F6F6F7] px-3 py-2 text-xs font-semibold text-[#5A5D64] hover:bg-[#ECECEE]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-16 text-xs text-[#6C6F75]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#FF7426]" />
          Loading...
        </div>
      ) : (
        <div className="space-y-4">
          {!isOff && (
            <>
              {/* Shifts Editor */}
              <div className="soft-card space-y-3 rounded-[28px] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#141416]">
                    Shifts & Slot Count
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setBlocks([
                          { startTime: "10:00", endTime: "13:00", slotCount: 5 },
                          { startTime: "15:00", endTime: "19:00", slotCount: 8 },
                        ]);
                        setDisabledTimes([]);
                      }}
                      className="rounded-full bg-[#F6F6F7] px-3 py-1.5 text-[11px] font-semibold text-[#5A5D64] hover:bg-[#ECECEE]"
                    >
                      10–1 (5) · 3–7 (8)
                    </button>
                    <button
                      type="button"
                      onClick={addBlock}
                      className="inline-flex items-center gap-1 rounded-full bg-[#141416] px-3.5 py-1.5 text-xs font-bold text-white"
                    >
                      <Plus className="h-3.5 w-3.5 text-[#FF7426]" />
                      Shift
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {blocks.map((block, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 items-center gap-2 rounded-2xl bg-[#F6F6F7] p-3"
                    >
                      <div className="col-span-5 sm:col-span-4">
                        <label className="mb-1 block text-[10px] font-semibold text-[#8A8D93]">
                          From
                        </label>
                        <input
                          type="time"
                          value={block.startTime}
                          onChange={(e) =>
                            updateBlock(idx, "startTime", e.target.value)
                          }
                          className="w-full rounded-xl bg-white px-2.5 py-2 text-xs font-bold text-[#141416] focus:outline-none"
                        />
                      </div>

                      <div className="col-span-5 sm:col-span-4">
                        <label className="mb-1 block text-[10px] font-semibold text-[#8A8D93]">
                          To
                        </label>
                        <input
                          type="time"
                          value={block.endTime}
                          onChange={(e) =>
                            updateBlock(idx, "endTime", e.target.value)
                          }
                          className="w-full rounded-xl bg-white px-2.5 py-2 text-xs font-bold text-[#141416] focus:outline-none"
                        />
                      </div>

                      <div className="col-span-8 sm:col-span-3">
                        <label className="mb-1 block text-[10px] font-semibold text-[#8A8D93]">
                          Slots
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={48}
                          value={block.slotCount}
                          onChange={(e) =>
                            updateBlock(idx, "slotCount", Number(e.target.value))
                          }
                          className="w-full rounded-xl bg-white px-3 py-2 text-xs font-bold text-[#FF7426] focus:outline-none"
                        />
                      </div>

                      <div className="col-span-4 flex justify-end pt-4 sm:col-span-1">
                        <button
                          type="button"
                          onClick={() => removeBlock(idx)}
                          aria-label="Remove shift"
                          className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-50 text-rose-500"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Add Single Custom Time */}
                <div className="flex items-center gap-2 pt-1">
                  <div className="flex items-center gap-2 rounded-full bg-[#F6F6F7] px-3.5 py-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#FF7426]" />
                    <input
                      type="time"
                      value={newCustomTime}
                      onChange={(e) => setNewCustomTime(e.target.value)}
                      className="bg-transparent text-xs font-bold text-[#141416] focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={addCustomTime}
                    className="rounded-full bg-[#F6F6F7] px-3.5 py-2 text-xs font-bold text-[#141416] hover:bg-[#ECECEE]"
                  >
                    + Custom Slot
                  </button>
                </div>
              </div>

              {/* Live Generated Slot Preview (tap any slot to toggle ON/OFF) */}
              <div className="soft-card space-y-3 rounded-[28px] p-5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#141416]">
                    Live Slots
                  </span>
                  <span className="rounded-full bg-[#141416] px-3 py-1 text-xs font-bold text-white">
                    {activeSlotCount} active
                  </span>
                </div>

                {allCandidateTimes.length === 0 ? (
                  <p className="py-4 text-center text-xs text-[#8A8D93]">
                    Add a shift above to generate slots.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {allCandidateTimes.map((t) => {
                      const disabled = disabledTimes.includes(t);
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => toggleSlotTime(t)}
                          className={`rounded-full px-3.5 py-2 text-xs font-semibold transition-all ${
                            disabled
                              ? "bg-[#EEEEF0] text-[#A4A7AE] line-through"
                              : "bg-[#FFF4EC] text-[#141416] ring-1 ring-[#FF7426]/35 hover:bg-[#FF7426] hover:text-white"
                          }`}
                        >
                          {formatTime12h(t)}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          {error && (
            <p className="rounded-2xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-600">
              {error}
            </p>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#FF7426] py-3.5 text-sm font-bold text-white orange-glow hover:bg-[#EB6519] disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {scope === "DEFAULT"
              ? "Save Daily Default"
              : isOff
              ? `Mark ${formatDisplayDate(selectedDate)} Off`
              : `Save for ${formatDisplayDate(selectedDate)}`}
          </button>

          {/* Existing Date Overrides Quick List */}
          {overrides.length > 0 && (
            <div className="soft-card space-y-2.5 rounded-[24px] p-4">
              <span className="text-xs font-bold text-[#8A8D93]">
                Custom Dates
              </span>
              <div className="flex flex-wrap gap-2">
                {overrides.map((ov) => (
                  <button
                    key={ov.date}
                    type="button"
                    onClick={() => {
                      setScope("DATE");
                      setSelectedDate(ov.date);
                    }}
                    className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                      ov.isOff
                        ? "bg-rose-50 text-rose-600"
                        : "bg-[#FFF4EC] text-[#FF7426]"
                    }`}
                  >
                    {formatDisplayDate(ov.date)} {ov.isOff ? "· Off" : ""}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
