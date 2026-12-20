"use client";

import { useEffect, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Upload,
  Check,
  X,
  Loader2,
  MessageCircle,
  KeyRound,
  Mail,
  Lock,
} from "lucide-react";
import type { BarberProfile } from "@/types";
import { formatINR } from "@/lib/format";

interface ServiceDraft {
  name: string;
  price: number;
  durationMin: number;
  description: string;
}

const PRESET_PHOTOS = [
  { label: "Photo 1", url: "/images/barber-arjun.jpg" },
  { label: "Photo 2", url: "/images/barber-kabir.jpg" },
  { label: "Photo 3", url: "/images/barber-rohan.jpg" },
];

const DEFAULT_SERVICES: ServiceDraft[] = [
  { name: "Haircut", price: 350, durationMin: 35, description: "" },
  { name: "Beard Trim", price: 200, durationMin: 20, description: "" },
  { name: "Haircut + Beard", price: 500, durationMin: 50, description: "" },
];

export default function AdminBarbersPage() {
  const [barbers, setBarbers] = useState<BarberProfile[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [role, setRole] = useState("Master Barber");
  const [specialty, setSpecialty] = useState("Haircut & Beard");
  const [phone, setPhone] = useState("");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [experienceYrs, setExperienceYrs] = useState(4);
  const [photoUrl, setPhotoUrl] = useState("/images/barber-arjun.jpg");
  const [isAvailable, setIsAvailable] = useState(true);
  const [services, setServices] = useState<ServiceDraft[]>(DEFAULT_SERVICES);

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function loadBarbers() {
    setLoading(true);
    try {
      const res = await fetch("/api/barbers?all=true", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setBarbers(data.barbers || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBarbers();
  }, []);

  function openCreateModal() {
    setEditingId(null);
    setName("");
    setRole("Master Barber");
    setSpecialty("Haircut & Beard");
    setPhone("");
    setLoginEmail("");
    setLoginPassword("");
    setExperienceYrs(4);
    setPhotoUrl("/images/barber-arjun.jpg");
    setIsAvailable(true);
    setServices([...DEFAULT_SERVICES]);
    setError("");
    setModalOpen(true);
  }

  function openEditModal(barber: BarberProfile) {
    setEditingId(barber.id);
    setName(barber.name);
    setRole(barber.role);
    setSpecialty(barber.specialty);
    setPhone(barber.phone || "");
    setLoginEmail(barber.loginEmail || "");
    setLoginPassword("");
    setExperienceYrs(barber.experienceYrs);
    setPhotoUrl(barber.photoUrl);
    setIsAvailable(barber.isAvailable);
    setServices(
      barber.services.length > 0
        ? barber.services.map((s) => ({
            name: s.name,
            price: s.price,
            durationMin: s.durationMin,
            description: s.description || "",
          }))
        : [...DEFAULT_SERVICES]
    );
    setError("");
    setModalOpen(true);
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Upload failed.");
        return;
      }
      setPhotoUrl(data.url);
    } catch {
      setError("Upload failed.");
    } finally {
      setUploadingPhoto(false);
    }
  }

  function updateService(
    idx: number,
    field: keyof ServiceDraft,
    value: string | number
  ) {
    setServices((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, [field]: value } : s))
    );
  }

  async function handleSaveBarber(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const validServices = services.filter(
      (s) => s.name.trim().length >= 2 && s.price > 0
    );
    if (name.trim().length < 2 || validServices.length === 0) {
      setError("Enter barber name and at least one service.");
      return;
    }

    const basePrice = Math.min(...validServices.map((s) => Number(s.price)));
    setSaving(true);
    try {
      const res = await fetch(
        editingId ? `/api/barbers/${editingId}` : "/api/barbers",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            role,
            specialty,
            phone,
            loginEmail,
            ...(loginPassword.trim() ? { password: loginPassword.trim() } : {}),
            experienceYrs: Number(experienceYrs),
            photoUrl,
            basePrice,
            isAvailable,
            services: validServices.map((s) => ({
              name: s.name,
              price: Number(s.price),
              durationMin: Number(s.durationMin) || 30,
              description: s.description,
            })),
          }),
        }
      );
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Save failed.");
        return;
      }
      setModalOpen(false);
      await loadBarbers();
    } finally {
      setSaving(false);
    }
  }

  async function toggleAvailability(barber: BarberProfile) {
    await fetch(`/api/barbers/${barber.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isAvailable: !barber.isAvailable }),
    });
    await loadBarbers();
  }

  async function deleteBarber(barber: BarberProfile) {
    if (!confirm(`Delete ${barber.name}?`)) return;
    await fetch(`/api/barbers/${barber.id}`, { method: "DELETE" });
    await loadBarbers();
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-[#141416]">Barbers</h1>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#FF7426] px-4 py-2.5 text-xs font-bold text-white orange-glow"
        >
          <Plus className="h-4 w-4" />
          Add Barber
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-xs text-[#8A8D93]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#FF7426]" />
          Loading...
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {barbers.map((barber) => (
            <div
              key={barber.id}
              className="soft-card flex flex-col rounded-[26px] p-3"
            >
              <div className="relative aspect-[4/3.2] overflow-hidden rounded-[20px] bg-[#ECECEE]">
                <img
                  src={barber.photoUrl}
                  alt={barber.name}
                  className="h-full w-full object-cover object-top"
                />
                <button
                  type="button"
                  onClick={() => toggleAvailability(barber)}
                  className={`absolute left-2.5 top-2.5 rounded-full px-3 py-1 text-[11px] font-bold shadow-sm ${
                    barber.isAvailable
                      ? "bg-white text-emerald-600"
                      : "bg-[#141416]/80 text-white"
                  }`}
                >
                  {barber.isAvailable ? "● Available" : "○ Off Duty"}
                </button>
              </div>

              <div className="mt-3 flex flex-1 flex-col justify-between px-1">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-[#141416]">
                      {barber.name}
                    </h3>
                    <span className="text-sm font-bold text-[#FF7426]">
                      {formatINR(barber.basePrice)}
                    </span>
                  </div>

                  <p className="mt-1 flex items-center gap-1.5 text-[11px] font-medium text-[#6C6F75]">
                    <MessageCircle className="h-3.5 w-3.5 text-[#199E49]" />
                    {barber.phone ? barber.phone : "Alerts → Owner"}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-[#6C6F75]">
                    <KeyRound className="h-3.5 w-3.5 text-[#FF7426]" />
                    <span className="truncate">
                      {barber.loginEmail || "No login set"}
                    </span>
                  </p>

                  <div className="mt-2.5 space-y-1.5 rounded-2xl bg-[#F6F6F7] p-3">
                    {barber.services.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="truncate pr-2 text-[#5A5D64]">
                          {s.name}
                        </span>
                        <span className="shrink-0 font-bold text-[#141416]">
                          {formatINR(s.price)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(barber)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#141416] py-2.5 text-xs font-bold text-white"
                  >
                    <Pencil className="h-3.5 w-3.5 text-[#FF7426]" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteBarber(barber)}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-50 text-rose-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center sm:p-4">
          <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[30px] bg-white shadow-2xl sm:rounded-[30px]">
            <div className="flex items-center justify-between border-b border-black/6 px-5 py-4">
              <h2 className="text-base font-bold text-[#141416]">
                {editingId ? "Edit Barber" : "Add Barber"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F6F6F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveBarber}
              className="flex-1 space-y-4 overflow-y-auto p-5"
            >
              {/* Photo */}
              <div className="flex items-center gap-3.5 rounded-2xl bg-[#F6F6F7] p-3">
                <img
                  src={photoUrl}
                  alt="Preview"
                  className="h-16 w-16 shrink-0 rounded-2xl object-cover"
                />
                <div className="flex-1 space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#FF7426] px-3.5 py-1.5 text-xs font-bold text-white">
                      {uploadingPhoto ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      Upload Photo
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>
                    {PRESET_PHOTOS.map((p) => (
                      <button
                        key={p.url}
                        type="button"
                        onClick={() => setPhotoUrl(p.url)}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                          photoUrl === p.url
                            ? "bg-[#141416] text-white"
                            : "bg-white text-[#6C6F75]"
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Barber Name"
                  className="col-span-2 rounded-2xl bg-[#F6F6F7] px-4 py-3 text-sm text-[#141416] placeholder:text-[#8A8D93] focus:outline-none sm:col-span-1"
                />
                <input
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="Role"
                  className="col-span-2 rounded-2xl bg-[#F6F6F7] px-4 py-3 text-sm text-[#141416] placeholder:text-[#8A8D93] focus:outline-none sm:col-span-1"
                />

                {/* Barber WhatsApp Number */}
                <div className="col-span-2 flex items-center gap-2 rounded-2xl bg-[#F6F6F7] px-3.5 py-1.5">
                  <MessageCircle className="h-4 w-4 shrink-0 text-[#199E49]" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Barber WhatsApp (blank = Owner's)"
                    className="flex-1 bg-transparent py-1.5 text-sm text-[#141416] placeholder:text-[#8A8D93] focus:outline-none"
                  />
                  {phone && (
                    <button
                      type="button"
                      onClick={() => setPhone("")}
                      className="rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-[#6C6F75]"
                    >
                      Use Owner
                    </button>
                  )}
                </div>

                {/* Barber Login Credentials */}
                <div className="col-span-2 grid grid-cols-2 gap-2 rounded-2xl border border-black/6 bg-[#FAF9F7] p-3">
                  <div className="col-span-2 flex items-center gap-1.5 text-[11px] font-bold text-[#141416]">
                    <KeyRound className="h-3.5 w-3.5 text-[#FF7426]" />
                    Barber Portal Login
                  </div>
                  <div className="relative col-span-2 sm:col-span-1">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8A8D93]" />
                    <input
                      type="email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="Login email"
                      className="w-full rounded-xl bg-white py-2.5 pl-9 pr-3 text-xs text-[#141416] placeholder:text-[#8A8D93] focus:outline-none"
                    />
                  </div>
                  <div className="relative col-span-2 sm:col-span-1">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8A8D93]" />
                    <input
                      type="password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder={editingId ? "New password (optional)" : "Set password"}
                      className="w-full rounded-xl bg-white py-2.5 pl-9 pr-3 text-xs text-[#141416] placeholder:text-[#8A8D93] focus:outline-none"
                    />
                  </div>
                </div>

                <input
                  type="number"
                  min={0}
                  max={45}
                  value={experienceYrs}
                  onChange={(e) => setExperienceYrs(Number(e.target.value))}
                  placeholder="Years Exp"
                  className="rounded-2xl bg-[#F6F6F7] px-4 py-3 text-sm text-[#141416] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setIsAvailable((v) => !v)}
                  className={`flex items-center justify-center gap-1.5 rounded-2xl text-xs font-bold ${
                    isAvailable
                      ? "bg-emerald-500/15 text-emerald-700"
                      : "bg-[#F6F6F7] text-[#8A8D93]"
                  }`}
                >
                  {isAvailable && <Check className="h-3.5 w-3.5" />}
                  {isAvailable ? "Available" : "Off Duty"}
                </button>
              </div>

              {/* Services */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#141416]">
                    Services & Prices (₹)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setServices((prev) => [
                        ...prev,
                        { name: "", price: 300, durationMin: 30, description: "" },
                      ])
                    }
                    className="text-xs font-bold text-[#FF7426]"
                  >
                    + Add
                  </button>
                </div>

                {services.map((svc, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-1.5">
                    <input
                      type="text"
                      required
                      value={svc.name}
                      onChange={(e) => updateService(idx, "name", e.target.value)}
                      placeholder="Service"
                      className="col-span-6 rounded-xl bg-[#F6F6F7] px-3 py-2 text-xs text-[#141416] focus:outline-none"
                    />
                    <input
                      type="number"
                      min={1}
                      required
                      value={svc.price}
                      onChange={(e) =>
                        updateService(idx, "price", Number(e.target.value))
                      }
                      placeholder="₹"
                      className="col-span-3 rounded-xl bg-[#F6F6F7] px-3 py-2 text-xs font-bold text-[#141416] focus:outline-none"
                    />
                    <input
                      type="number"
                      min={10}
                      value={svc.durationMin}
                      onChange={(e) =>
                        updateService(idx, "durationMin", Number(e.target.value))
                      }
                      placeholder="Min"
                      className="col-span-2 rounded-xl bg-[#F6F6F7] px-2 py-2 text-xs text-[#141416] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setServices((prev) =>
                          prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev
                        )
                      }
                      className="col-span-1 flex items-center justify-center rounded-xl bg-rose-50 text-rose-500"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {error && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-full bg-[#FF7426] py-3.5 text-sm font-bold text-white orange-glow disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="mx-auto h-4 w-4 animate-spin" />
                ) : editingId ? (
                  "Save Changes"
                ) : (
                  "Add Barber"
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
