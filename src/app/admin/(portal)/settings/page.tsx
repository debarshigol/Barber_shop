"use client";

import { useEffect, useState } from "react";
import {
  MessageCircle,
  Save,
  Send,
  CheckCircle2,
  ExternalLink,
  Loader2,
} from "lucide-react";
import type { ShopSettingsData, WhatsAppLogItem } from "@/types";

interface BarberRef {
  id: string;
  name: string;
  phone: string;
}

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<ShopSettingsData>({
    shopName: "Blade & Crown",
    tagline: "Pro Barber Shop",
    address: "",
    ownerWhatsapp: "+919876543210",
    notifyOwnerCopy: false,
    staffPin: "1234",
    openTime: "09:00",
    closeTime: "21:00",
    slotMinutes: 30,
    partialDepositPercent: 30,
    currency: "INR",
  });
  const [providerMode, setProviderMode] = useState("HYBRID_DEMO");
  const [logs, setLogs] = useState<WhatsAppLogItem[]>([]);
  const [barbers, setBarbers] = useState<BarberRef[]>([]);
  const [testTargetBarberId, setTestTargetBarberId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [toast, setToast] = useState("");

  async function loadAll() {
    setLoading(true);
    try {
      const [sRes, wRes] = await Promise.all([
        fetch("/api/settings"),
        fetch("/api/whatsapp"),
      ]);
      if (sRes.ok) {
        const sData = await sRes.json();
        if (sData.settings) setSettings(sData.settings);
        if (sData.whatsappProviderMode) setProviderMode(sData.whatsappProviderMode);
      }
      if (wRes.ok) {
        const wData = await wRes.json();
        setLogs(wData.logs || []);
        setBarbers(wData.barbers || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setToast("");
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopName: settings.shopName,
          address: settings.address,
          ownerWhatsapp: settings.ownerWhatsapp,
          notifyOwnerCopy: Boolean(settings.notifyOwnerCopy),
          staffPin: settings.staffPin,
          openTime: settings.openTime,
          closeTime: settings.closeTime,
          slotMinutes: Number(settings.slotMinutes),
          partialDepositPercent: Number(settings.partialDepositPercent),
        }),
      });
      if (res.ok) setToast("Saved");
    } finally {
      setSaving(false);
    }
  }

  async function handleTestWhatsApp() {
    setTesting(true);
    setToast("");
    try {
      const res = await fetch("/api/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          barberId: testTargetBarberId || undefined,
        }),
      });
      if (res.ok) {
        setToast("Alert triggered");
        await loadAll();
      }
    } finally {
      setTesting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-xs text-[#8A8D93]">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#FF7426]" />
        Loading...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[#141416]">WhatsApp & Shop</h1>
        {toast && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {toast}
          </span>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <form
          onSubmit={handleSaveSettings}
          className="soft-card space-y-3.5 rounded-[28px] p-5 lg:col-span-2"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#141416]">Settings</h2>
            <span className="rounded-full bg-[#F6F6F7] px-2.5 py-1 text-[10px] font-bold text-[#141416]">
              {providerMode === "META_CLOUD"
                ? "Meta Cloud"
                : providerMode === "TWILIO"
                ? "Twilio"
                : "Hybrid wa.me"}
            </span>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#8A8D93]">
              Owner WhatsApp (Solo / Default)
            </label>
            <input
              type="tel"
              required
              value={settings.ownerWhatsapp || ""}
              onChange={(e) =>
                setSettings({ ...settings, ownerWhatsapp: e.target.value })
              }
              className="w-full rounded-2xl bg-[#F6F6F7] px-4 py-2.5 text-sm font-semibold text-[#141416] focus:outline-none"
            />
          </div>

          {/* Toggle: Also CC Owner on Team Barber Bookings */}
          <label className="flex items-center justify-between gap-3 rounded-2xl bg-[#F6F6F7] px-4 py-3 cursor-pointer">
            <span className="text-xs font-semibold text-[#141416]">
              Also copy Owner on barber bookings
            </span>
            <input
              type="checkbox"
              checked={Boolean(settings.notifyOwnerCopy)}
              onChange={(e) =>
                setSettings({ ...settings, notifyOwnerCopy: e.target.checked })
              }
              className="h-4 w-4 accent-[#FF7426]"
            />
          </label>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#8A8D93]">
              Barber QR Scanner PIN
            </label>
            <input
              type="text"
              required
              minLength={4}
              maxLength={12}
              value={settings.staffPin || "1234"}
              onChange={(e) =>
                setSettings({ ...settings, staffPin: e.target.value })
              }
              className="w-full rounded-2xl bg-[#F6F6F7] px-4 py-2.5 text-sm font-bold tracking-widest text-[#141416] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#8A8D93]">
              Shop Name
            </label>
            <input
              type="text"
              required
              value={settings.shopName}
              onChange={(e) =>
                setSettings({ ...settings, shopName: e.target.value })
              }
              className="w-full rounded-2xl bg-[#F6F6F7] px-4 py-2.5 text-sm text-[#141416] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#8A8D93]">
              Address
            </label>
            <input
              type="text"
              value={settings.address}
              onChange={(e) =>
                setSettings({ ...settings, address: e.target.value })
              }
              className="w-full rounded-2xl bg-[#F6F6F7] px-4 py-2.5 text-sm text-[#141416] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#8A8D93]">
                Open
              </label>
              <input
                type="time"
                value={settings.openTime}
                onChange={(e) =>
                  setSettings({ ...settings, openTime: e.target.value })
                }
                className="w-full rounded-2xl bg-[#F6F6F7] px-3 py-2.5 text-sm text-[#141416] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#8A8D93]">
                Close
              </label>
              <input
                type="time"
                value={settings.closeTime}
                onChange={(e) =>
                  setSettings({ ...settings, closeTime: e.target.value })
                }
                className="w-full rounded-2xl bg-[#F6F6F7] px-3 py-2.5 text-sm text-[#141416] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#8A8D93]">
                Slot (min)
              </label>
              <select
                value={settings.slotMinutes}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    slotMinutes: Number(e.target.value),
                  })
                }
                className="w-full rounded-2xl bg-[#F6F6F7] px-3 py-2.5 text-sm text-[#141416] focus:outline-none"
              >
                <option value={15}>15</option>
                <option value={30}>30</option>
                <option value={45}>45</option>
                <option value={60}>60</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#8A8D93]">
                Deposit (%)
              </label>
              <input
                type="number"
                min={10}
                max={90}
                value={settings.partialDepositPercent}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    partialDepositPercent: Number(e.target.value),
                  })
                }
                className="w-full rounded-2xl bg-[#F6F6F7] px-3 py-2.5 text-sm text-[#141416] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#FF7426] py-3 text-sm font-bold text-white orange-glow disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save
          </button>
        </form>

        {/* WhatsApp Logs */}
        <div className="soft-card rounded-[28px] p-5 lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#141416]">
              <MessageCircle className="h-4 w-4 text-[#199E49]" />
              WhatsApp Alerts
            </h2>

            <div className="flex items-center gap-2">
              <select
                value={testTargetBarberId}
                onChange={(e) => setTestTargetBarberId(e.target.value)}
                className="rounded-full bg-[#F6F6F7] px-3 py-2 text-xs font-semibold text-[#141416] focus:outline-none"
              >
                <option value="">Owner (Solo)</option>
                {barbers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleTestWhatsApp}
                disabled={testing}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366] px-3.5 py-2 text-xs font-bold text-white"
              >
                {testing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                Test
              </button>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {logs.map((log) => (
              <div key={log.id} className="rounded-2xl bg-[#F6F6F7] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        log.recipientRole === "BARBER"
                          ? "bg-[#FF7426]/15 text-[#FF7426]"
                          : "bg-[#141416] text-white"
                      }`}
                    >
                      {log.recipientRole === "BARBER"
                        ? `Barber · ${log.recipientName || ""}`
                        : "Owner"}
                    </span>
                    <span className="font-bold text-[#141416]">
                      {log.recipientPhone}
                    </span>
                  </div>
                  <span className="text-[#8A8D93]">
                    {new Date(log.createdAt).toLocaleString("en-IN", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-line rounded-xl bg-white p-3 text-xs leading-relaxed text-[#3A3C42]">
                  {log.message}
                </p>
                {log.waMeUrl && (
                  <div className="mt-2 flex justify-end">
                    <a
                      href={log.waMeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#199E49]"
                    >
                      Open WhatsApp
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
