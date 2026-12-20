"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import {
  Camera,
  CameraOff,
  Upload,
  Search,
  CheckCircle2,
  Scissors,
  AlertCircle,
  Loader2,
  RotateCcw,
  Wallet,
  Sparkles,
} from "lucide-react";
import type { BookingRecord } from "@/types";
import { formatINR, formatDisplayDate, formatTime12h } from "@/lib/format";

interface VerifiedPayload {
  verified: boolean;
  verifiedBy: string;
  shopName: string;
  booking: BookingRecord;
}

export function QrScannerClient() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [manualCode, setManualCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<VerifiedPayload | null>(null);

  const [actionLoading, setActionLoading] = useState(false);
  const [collectDue, setCollectDue] = useState(false);
  const [collectMode, setCollectMode] = useState<"UPI" | "CARD" | "CASH">("UPI");

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const verifyQrPayload = useCallback(
    async (qrData: string) => {
      setError("");
      setVerifying(true);
      stopCamera();
      try {
        const res = await fetch("/api/bookings/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ qrData }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Invalid QR ticket.");
          setResult(null);
          return;
        }
        setResult(data);
        setCollectDue(false);
      } catch {
        setError("Network error while verifying.");
      } finally {
        setVerifying(false);
      }
    },
    [stopCamera]
  );

  async function startCamera() {
    setCameraError("");
    setError("");
    setResult(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);

      scanTimerRef.current = window.setInterval(() => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas || video.readyState !== video.HAVE_ENOUGH_DATA) return;

        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;

        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: "dontInvert",
        });

        if (code?.data) {
          verifyQrPayload(code.data);
        }
      }, 180);
    } catch {
      setCameraError("Camera unavailable. Upload ticket photo or enter code.");
      setCameraActive(false);
    }
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      URL.revokeObjectURL(url);
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const decoded = jsQR(imageData.data, imageData.width, imageData.height);
      if (decoded?.data) {
        verifyQrPayload(decoded.data);
      } else {
        setError("No QR code found in image.");
      }
    };
    img.src = url;
    e.target.value = "";
  }

  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!manualCode.trim()) return;
    await verifyQrPayload(manualCode.trim());
  }

  async function handleBookingAction(action: "START_HAIRCUT" | "COMPLETE") {
    if (!result) return;
    setActionLoading(true);
    setError("");
    const balance = Math.max(
      0,
      result.booking.totalAmount - result.booking.paidAmount
    );
    try {
      const res = await fetch("/api/bookings/verify", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: result.booking.id,
          action,
          ...(collectDue && balance > 0
            ? { collectPayment: { amount: balance, mode: collectMode } }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Update failed.");
        return;
      }
      setResult({ ...result, booking: data.booking });
      setCollectDue(false);
    } catch {
      setError("Network error.");
    } finally {
      setActionLoading(false);
    }
  }

  const booking = result?.booking;
  const balanceDue = booking
    ? Math.max(0, booking.totalAmount - booking.paidAmount)
    : 0;

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <canvas ref={canvasRef} className="hidden" />

      {/* Scanner Panel (hidden once verified result is shown) */}
      {!booking && (
        <div className="soft-card overflow-hidden rounded-[28px] p-5 space-y-4">
          {/* Camera Preview Area */}
          <div className="relative flex aspect-square max-h-72 w-full items-center justify-center overflow-hidden rounded-3xl bg-[#141416]">
            {cameraActive ? (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                />
                {/* Orange Viewfinder Brackets */}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="relative h-48 w-48">
                    <span className="absolute left-0 top-0 h-8 w-8 rounded-tl-2xl border-l-4 border-t-4 border-[#FF7426]" />
                    <span className="absolute right-0 top-0 h-8 w-8 rounded-tr-2xl border-r-4 border-t-4 border-[#FF7426]" />
                    <span className="absolute bottom-0 left-0 h-8 w-8 rounded-bl-2xl border-b-4 border-l-4 border-[#FF7426]" />
                    <span className="absolute bottom-0 right-0 h-8 w-8 rounded-br-2xl border-b-4 border-r-4 border-[#FF7426]" />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="absolute bottom-3 right-3 flex h-10 w-10 items-center justify-center rounded-full bg-black/70 text-white"
                >
                  <CameraOff className="h-4.5 w-4.5" />
                </button>
              </>
            ) : (
              <div className="flex flex-col items-center gap-3 p-6 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#FF7426]/15 text-[#FF7426]">
                  <Camera className="h-7 w-7" />
                </div>
                <button
                  type="button"
                  onClick={startCamera}
                  className="rounded-full bg-[#FF7426] px-6 py-3 text-xs font-bold text-white orange-glow hover:bg-[#EB6519]"
                >
                  Start Camera Scan
                </button>
              </div>
            )}
          </div>

          {cameraError && (
            <p className="text-center text-xs font-medium text-[#8A8D93]">
              {cameraError}
            </p>
          )}

          {/* Scan from Uploaded Ticket PNG */}
          <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#F6F6F7] py-3 text-xs font-bold text-[#141416] hover:bg-[#ECECEE]">
            <Upload className="h-4 w-4 text-[#FF7426]" />
            Scan Ticket Photo
            <input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
            />
          </label>

          {/* Manual Booking Code Fallback */}
          <form onSubmit={handleManualSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A8D93]" />
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Booking code (e.g. BC-1042)"
                className="w-full rounded-full bg-[#F6F6F7] py-3 pl-10 pr-4 text-xs font-semibold text-[#141416] placeholder:text-[#8A8D93] focus:outline-none focus:ring-2 focus:ring-[#FF7426]/30"
              />
            </div>
            <button
              type="submit"
              disabled={verifying}
              className="rounded-full bg-[#141416] px-5 py-3 text-xs font-bold text-white disabled:opacity-50"
            >
              {verifying ? <Loader2 className="h-4 w-4 animate-spin" /> : "Verify"}
            </button>
          </form>

          {error && (
            <div className="flex items-center gap-2 rounded-2xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-600">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}
        </div>
      )}

      {/* Verified Booking Card */}
      {booking && (
        <div className="soft-card overflow-hidden rounded-[28px] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                booking.status === "CANCELLED"
                  ? "bg-rose-50 text-rose-600"
                  : booking.status === "IN_PROGRESS"
                  ? "bg-[#FF7426]/15 text-[#FF7426]"
                  : "bg-emerald-50 text-emerald-600"
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              {booking.status === "IN_PROGRESS"
                ? "Haircut In Progress"
                : booking.status === "COMPLETED"
                ? "Completed"
                : booking.status === "CANCELLED"
                ? "Cancelled"
                : "Ticket Verified"}
            </span>
            <span className="rounded-full bg-[#141416] px-3 py-1 text-xs font-bold text-white">
              {booking.bookingCode}
            </span>
          </div>

          {/* Customer & Barber */}
          <div className="flex items-center gap-3.5 rounded-2xl bg-[#F6F6F7] p-3.5">
            <img
              src={booking.barber.photoUrl}
              alt={booking.barber.name}
              className="h-14 w-14 rounded-2xl object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="text-base font-bold text-[#141416]">
                {booking.customerName}
              </p>
              <p className="text-xs text-[#8A8D93]">{booking.customerPhone}</p>
              <p className="mt-0.5 text-xs font-semibold text-[#FF7426]">
                Barber: {booking.barber.name}
              </p>
            </div>
          </div>

          {/* Slot & Services */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-2xl bg-[#F6F6F7] p-3">
              <p className="text-[#8A8D93]">Date</p>
              <p className="mt-0.5 font-bold text-[#141416]">
                {formatDisplayDate(booking.appointmentDate)}
              </p>
            </div>
            <div className="rounded-2xl bg-[#F6F6F7] p-3">
              <p className="text-[#8A8D93]">Time</p>
              <p className="mt-0.5 font-bold text-[#141416]">
                {formatTime12h(booking.appointmentTime)}
              </p>
            </div>
            <div className="col-span-2 rounded-2xl bg-[#F6F6F7] p-3 flex items-center justify-between gap-2">
              <span className="font-semibold text-[#141416]">
                {booking.services.map((s) => s.name).join(" · ")}
              </span>
              <span className="shrink-0 font-bold text-[#141416]">
                {formatINR(booking.totalAmount)}
              </span>
            </div>
          </div>

          {/* Payment Status */}
          <div className="rounded-2xl border border-black/6 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#8A8D93]">Payment</span>
              <span
                className={`font-bold ${
                  balanceDue === 0 ? "text-emerald-600" : "text-[#FF7426]"
                }`}
              >
                {balanceDue === 0
                  ? `Full Paid (${booking.paymentMode})`
                  : `Paid ${formatINR(booking.paidAmount)} · Due ${formatINR(balanceDue)}`}
              </span>
            </div>

            {balanceDue > 0 && booking.status !== "CANCELLED" && (
              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 text-xs font-semibold text-[#141416] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={collectDue}
                    onChange={(e) => setCollectDue(e.target.checked)}
                    className="h-4 w-4 accent-[#FF7426]"
                  />
                  <Wallet className="h-3.5 w-3.5 text-[#FF7426]" />
                  Collect {formatINR(balanceDue)} now
                </label>

                {collectDue && (
                  <div className="grid grid-cols-3 gap-1.5">
                    {(["UPI", "CARD", "CASH"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setCollectMode(m)}
                        className={`rounded-full py-1.5 text-xs font-bold ${
                          collectMode === m
                            ? "bg-[#141416] text-white"
                            : "bg-[#F6F6F7] text-[#5A5D64]"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
              {error}
            </p>
          )}

          {/* Action Buttons */}
          <div className="space-y-2.5">
            {booking.status === "CONFIRMED" && (
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => handleBookingAction("START_HAIRCUT")}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#FF7426] py-3.5 text-sm font-bold text-white orange-glow hover:bg-[#EB6519] disabled:opacity-50"
              >
                {actionLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <Scissors className="h-4.5 w-4.5" />
                    Start Haircut
                  </>
                )}
              </button>
            )}

            {booking.status === "IN_PROGRESS" && (
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => handleBookingAction("COMPLETE")}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 py-3.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {actionLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <Sparkles className="h-4.5 w-4.5" />
                    Finish Haircut
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setResult(null);
                setManualCode("");
                setError("");
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#F6F6F7] py-3 text-xs font-bold text-[#141416] hover:bg-[#ECECEE]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Scan Next Ticket
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
