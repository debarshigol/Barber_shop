import { getAuthenticatedScanner } from "@/lib/auth";
import { StaffScanGate } from "@/components/StaffScanGate";

export const dynamic = "force-dynamic";

export default async function StaffScanPage() {
  const scanner = await getAuthenticatedScanner();
  return <StaffScanGate initialScanner={scanner} />;
}
