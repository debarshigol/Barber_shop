"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  X,
  CheckCircle2,
  RotateCcw,
  Loader2,
  Calendar,
  Clock,
} from "lucide-react";
import {
  timeToMinutes,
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

  // Builder inputs for adding a new slot block
  const [draftStart, setDraftStart] = useState("10:00");
  const [draftEnd, setDraftEnd] = useState("13:00");
  const [draftCount, setDraftCount] = useState(5);

  const [blocks, setBlocks] = useState<SlotBlock[]>([]);
  const [isOff, setIsOff] = useState(false);
  const [hasDateOverride, setHasDateOverride] = useState(false);
  const [overrides, setOverrides] = useState<OverrideSummary[]>([]);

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
          setIsOff(false);
          setHasDateOverride(false);
        } else if (data.dateOverride) {
          const ovSch: BarberSlotSchedule = data.dateOverride.schedule;
          setBlocks(ovSch.blocks || []);
          setIsOff(Boolean(data.dateOverride.isOff));
          setHasDateOverride(true);
        } else {
          setBlocks(defaultSch.blocks || []);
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

  function handleAddToSlot(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (timeToMinutes(draftEnd) <= timeToMinutes(draftStart)) {
      setError("End time must be after start time.");
      return;
    }
    const count = Math.max(1, Math.min(48, Number(draftCount) || 1));
    setBlocks((prev) =>
      [...prev, { startTime: draftStart, endTime: draftEnd, slotCount: count }].sort(
        (a, b) => a.startTime.localeCompare(b.startTime)
      )
    );
  }

  function removeBlock(idx: number) {
    setBlocks((prev) => prev.filter((_, i) => i !== idx));
  }

  async function saveSchedule(targetScope: "DEFAULT" | "DATE") {
    setError("");
    setToast("");
    if (!isOff && blocks.length === 0) {
      setError("Add at least one slot timing first.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/barber/slots", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope: targetScope,
          date: targetScope === "DATE" ? selectedDate : undefined,
          isOff: targetScope === "DATE" ? isOff : false,
          blocks: blocks.map((b) => ({
            startTime: b.startTime,
            endTime: b.endTime,
            slotCount: Math.max(1, Number(b.slotCount) || 1),
          })),
          customTimes: [],
          disabledTimes: [],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save slots.");
        return;
      }
      setToast(
        targetScope === "DEFAULT"
          ? "Set as default"
          : `Saved for ${formatDisplayDate(selectedDate)}`
      );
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

  const totalSlotCount = blocks.reduce((sum, b) => sum + (b.slotCount || 0), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-[#141416]">My Slots</h1>
        {toast && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {toast}
          </span>
        )}
      </div>

      {/* Mode Switcher */}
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
          Default Schedule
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

      {/* Specific Date Selector */}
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
                className="inline-flex items-center gap-1 rounded-full bg-[#F6F6F7] px-3 py-2 text-xs font-semibold text-[#5A5D64]"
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
              {/* Timing Builder -> Add to Slots */}
              <form
                onSubmit={handleAddToSlot}
                className="soft-card space-y-3.5 rounded-[28px] p-5"
              >
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#8A8D93]">
                      From
                    </label>
                    <input
                      type="time"
                      required
                      value={draftStart}
                      onChange={(e) => setDraftStart(e.target.value)}
                      className="w-full rounded-2xl bg-[#F6F6F7] px-3.5 py-3 text-xs font-bold text-[#141416] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#8A8D93]">
                      To
                    </label>
                    <input
                      type="time"
                      required
                      value={draftEnd}
                      onChange={(e) => setDraftEnd(e.target.value)}
                      className="w-full rounded-2xl bg-[#F6F6F7] px-3.5 py-3 text-xs font-bold text-[#141416] focus:outline-none"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <label className="mb-1 block text-[11px] font-semibold text-[#8A8D93]">
                      Total Slots
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={48}
                      required
                      value={draftCount}
                      onChange={(e) => setDraftCount(Number(e.target.value))}
                      className="w-full rounded-2xl bg-[#F6F6F7] px-3.5 py-3 text-xs font-bold text-[#FF7426] focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#141416] py-3 text-xs font-bold text-white hover:bg-black"
                >
                  <Plus className="h-4 w-4 text-[#FF7426]" />
                  Add to Slots
                </button>
              </form>

              {/* Added Slots List */}
              <div className="soft-card space-y-2.5 rounded-[28px] p-5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#141416]">
                    Added Slots
                  </span>
                  <span className="rounded-full bg-[#F6F6F7] px-3 py-1 text-xs font-bold text-[#141416]">
                    {totalSlotCount} slots
                  </span>
                </div>

                {blocks.length === 0 ? (
                  <p className="py-4 text-center text-xs text-[#8A8D93]">
                    No slots added yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {blocks.map((block, idx) => (
                      <div
                        key={`${block.startTime}-${block.endTime}-${idx}`}
                        className="flex items-center justify-between gap-3 rounded-2xl bg-[#F6F6F7] px-4 py-3"
                      >
                        <div className="flex items-center gap-2.5">
                          <Clock className="h-4 w-4 text-[#FF7426]" />
                          <span className="text-xs font-bold text-[#141416]">
                            {formatTime12h(block.startTime)} –{" "}
                            {formatTime12h(block.endTime)}
                          </span>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-[#FF7426]">
                            {block.slotCount} slots
                          </span>
                          <button
                            type="button"
                            onClick={() => removeBlock(idx)}
                            aria-label="Remove slot"
                            className="flex h-7 w-7 items-center justify-center rounded-full bg-rose-50 text-rose-500"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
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

          {/* Primary Save / Set as Default Action */}
          {scope === "DEFAULT" ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => saveSchedule("DEFAULT")}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#FF7426] py-3.5 text-sm font-bold text-white orange-glow hover:bg-[#EB6519] disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Set as Default"
              )}
            </button>
          ) : (
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                disabled={saving}
                onClick={() => saveSchedule("DATE")}
                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#FF7426] py-3.5 text-sm font-bold text-white orange-glow hover:bg-[#EB6519] disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : isOff ? (
                  `Mark ${formatDisplayDate(selectedDate)} Off`
                ) : (
                  `Save for ${formatDisplayDate(selectedDate)}`
                )}
              </button>
              {!isOff && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => saveSchedule("DEFAULT")}
                  className="rounded-full bg-[#141416] px-6 py-3.5 text-sm font-bold text-white disabled:opacity-50"
                >
                  Set as Default
                </button>
              )}
            </div>
          )}

          {/* Custom Date Overrides */}
          {overrides.length > 0 && (
            <div className="soft-card space-y-2 rounded-[24px] p-4">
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
