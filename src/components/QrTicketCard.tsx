"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download, Check, MessageCircle, Scissors, MapPin } from "lucide-react";
import type { SavedPhoneTicket } from "@/lib/tickets";
import { buildQrPayload } from "@/lib/tickets";
import { formatINR, formatDisplayDate, formatTime12h } from "@/lib/format";

interface QrTicketCardProps {
  ticket: SavedPhoneTicket;
  compact?: boolean;
}

export function QrTicketCard({ ticket, compact = false }: QrTicketCardProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [downloaded, setDownloaded] = useState(false);

  const qrPayload = buildQrPayload(ticket.bookingCode, ticket.qrToken);
  const balanceDue = Math.max(0, ticket.totalAmount - ticket.paidAmount);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrPayload, {
      width: 420,
      margin: 2,
      color: { dark: "#141416", light: "#FFFFFF" },
      errorCorrectionLevel: "M",
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [qrPayload]);

  async function handleSaveToPhone() {
    if (!qrDataUrl) return;

    // Render complete boarding-pass ticket card onto high-res canvas
    const canvas = document.createElement("canvas");
    const w = 760;
    const h = 1120;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Canvas backdrop
    ctx.fillStyle = "#F6F6F7";
    ctx.fillRect(0, 0, w, h);

    // Ticket container
    const pad = 40;
    const cardW = w - pad * 2;
    const cardH = h - pad * 2;

    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(pad, pad, cardW, cardH, 36);
    ctx.fill();

    // Header band
    ctx.fillStyle = "#141416";
    ctx.beginPath();
    ctx.roundRect(pad, pad, cardW, 180, [36, 36, 0, 0]);
    ctx.fill();

    // Orange accent bar
    ctx.fillStyle = "#FF7426";
    ctx.fillRect(pad, pad + 174, cardW, 6);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 34px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(ticket.shopName, pad + 36, pad + 78);

    ctx.fillStyle = "#B5B7BD";
    ctx.font = "400 21px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(ticket.shopAddress.slice(0, 44), pad + 36, pad + 118);

    // Booking Code pill
    ctx.fillStyle = "#FF7426";
    ctx.beginPath();
    ctx.roundRect(w - pad - 190, pad + 48, 154, 48, 24);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 22px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(ticket.bookingCode, w - pad - 113, pad + 80);
    ctx.textAlign = "left";

    // Draw QR code image
    const qrImg = new Image();
    await new Promise<void>((resolve) => {
      qrImg.onload = () => resolve();
      qrImg.src = qrDataUrl;
    });
    const qrSize = 320;
    ctx.drawImage(qrImg, (w - qrSize) / 2, pad + 215, qrSize, qrSize);

    // Dashed ticket perforation
    const dividerY = pad + 575;
    ctx.strokeStyle = "#E4E5E8";
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.moveTo(pad + 30, dividerY);
    ctx.lineTo(w - pad - 30, dividerY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Notch circles
    ctx.fillStyle = "#F6F6F7";
    ctx.beginPath();
    ctx.arc(pad, dividerY, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(w - pad, dividerY, 20, 0, Math.PI * 2);
    ctx.fill();

    // Ticket details grid
    const leftX = pad + 42;
    const rightX = w / 2 + 24;
    const drawField = (label: string, value: string, x: number, y: number) => {
      ctx.fillStyle = "#8A8D93";
      ctx.font = "500 20px -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.fillText(label, x, y);
      ctx.fillStyle = "#141416";
      ctx.font = "700 26px -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.fillText(value.slice(0, 22), x, y + 34);
    };

    drawField("Customer", ticket.customerName, leftX, dividerY + 62);
    drawField("Barber", ticket.barberName, rightX, dividerY + 62);
    drawField("Date", formatDisplayDate(ticket.appointmentDate), leftX, dividerY + 156);
    drawField("Time", formatTime12h(ticket.appointmentTime), rightX, dividerY + 156);

    const svcNames = ticket.services.map((s) => s.name).join(", ");
    drawField("Service", svcNames.slice(0, 38), leftX, dividerY + 250);

    const payText =
      balanceDue === 0
        ? `Paid ${formatINR(ticket.paidAmount)} (${ticket.paymentMode})`
        : `Paid ${formatINR(ticket.paidAmount)} · Due ${formatINR(balanceDue)}`;
    drawField("Payment", payText, leftX, dividerY + 344);

    // Footer instruction
    ctx.fillStyle = "#FF7426";
    ctx.font = "600 20px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Show this QR ticket at the shop counter", w / 2, pad + cardH - 34);

    // Export as PNG and save to phone
    const pngUrl = canvas.toDataURL("image/png");
    const fileName = `${ticket.shopName.replace(/\s+/g, "")}-${ticket.bookingCode}.png`;

    const link = document.createElement("a");
    link.href = pngUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 2500);
  }

  return (
    <div className="overflow-hidden rounded-[28px] bg-white shadow-[0_10px_30px_-10px_rgba(20,20,22,0.12)] border border-black/5">
      {/* Top Dark Header */}
      <div className="bg-[#141416] px-5 py-4 text-white">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FF7426] text-white">
              <Scissors className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{ticket.shopName}</p>
              <p className="flex items-center gap-1 truncate text-[11px] text-[#A4A6AC]">
                <MapPin className="h-3 w-3 shrink-0 text-[#FF7426]" />
                {ticket.shopAddress}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-[#FF7426] px-3 py-1 text-xs font-bold text-white">
            {ticket.bookingCode}
          </span>
        </div>
      </div>

      {/* QR Code Area */}
      <div className="flex flex-col items-center px-5 pt-5 pb-4">
        <div className="rounded-2xl border border-black/8 bg-white p-2.5 shadow-sm">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR Ticket ${ticket.bookingCode}`}
              className={compact ? "h-36 w-36" : "h-44 w-44"}
            />
          ) : (
            <div className={compact ? "h-36 w-36 bg-[#F6F6F7]" : "h-44 w-44 bg-[#F6F6F7]"} />
          )}
        </div>
        <span
          className={`mt-2.5 rounded-full px-3 py-0.5 text-[11px] font-bold ${
            ticket.status === "IN_PROGRESS"
              ? "bg-[#FF7426]/15 text-[#FF7426]"
              : ticket.status === "COMPLETED"
              ? "bg-emerald-500/15 text-emerald-600"
              : ticket.status === "CANCELLED"
              ? "bg-rose-500/15 text-rose-600"
              : "bg-black/5 text-[#141416]"
          }`}
        >
          {ticket.status === "IN_PROGRESS"
            ? "Haircut In Progress"
            : ticket.status === "COMPLETED"
            ? "Completed"
            : ticket.status === "CANCELLED"
            ? "Cancelled"
            : "Ready for Scan"}
        </span>
      </div>

      {/* Perforated Divider */}
      <div className="relative flex items-center">
        <div className="h-5 w-2.5 rounded-r-full bg-[#F6F6F7]" />
        <div className="flex-1 border-t border-dashed border-black/15" />
        <div className="h-5 w-2.5 rounded-l-full bg-[#F6F6F7]" />
      </div>

      {/* Details Grid */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 px-5 py-4 text-left">
        <div>
          <p className="text-[11px] text-[#8A8D93]">Customer</p>
          <p className="truncate text-sm font-bold text-[#141416]">
            {ticket.customerName}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-[#8A8D93]">Barber</p>
          <p className="truncate text-sm font-bold text-[#141416]">
            {ticket.barberName}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-[#8A8D93]">Date</p>
          <p className="text-xs font-bold text-[#141416]">
            {formatDisplayDate(ticket.appointmentDate)}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-[#8A8D93]">Time</p>
          <p className="text-xs font-bold text-[#141416]">
            {formatTime12h(ticket.appointmentTime)}
          </p>
        </div>
        <div className="col-span-2 flex items-center justify-between border-t border-black/6 pt-2.5">
          <p className="truncate pr-2 text-xs font-medium text-[#5A5D64]">
            {ticket.services.map((s) => s.name).join(" · ")}
          </p>
          <span
            className={`shrink-0 text-xs font-bold ${
              balanceDue === 0 ? "text-emerald-600" : "text-[#FF7426]"
            }`}
          >
            {balanceDue === 0
              ? `Paid ${formatINR(ticket.paidAmount)}`
              : `Due ${formatINR(balanceDue)}`}
          </span>
        </div>
      </div>

      {/* Save / Share Actions */}
      <div className="flex gap-2 px-5 pb-5">
        <button
          type="button"
          onClick={handleSaveToPhone}
          className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#FF7426] py-3 text-xs font-bold text-white orange-glow transition-colors hover:bg-[#EB6519]"
        >
          {downloaded ? (
            <>
              <Check className="h-4 w-4" />
              Saved to Phone
            </>
          ) : (
            <>
              <Download className="h-4 w-4" />
              Save Ticket
            </>
          )}
        </button>

        {ticket.waMeUrl && (
          <a
            href={ticket.waMeUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="WhatsApp"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#25D366]/15 text-[#199E49] hover:bg-[#25D366]/25"
          >
            <MessageCircle className="h-4.5 w-4.5" />
          </a>
        )}
      </div>
    </div>
  );
}
