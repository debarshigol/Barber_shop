import { QrScannerClient } from "@/components/QrScannerClient";

export default function BarberScanPage() {
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-[#141416]">Scan QR Ticket</h1>
      <QrScannerClient />
    </div>
  );
}
