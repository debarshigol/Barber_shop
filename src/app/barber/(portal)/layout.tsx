import { redirect } from "next/navigation";
import { getAuthenticatedBarber } from "@/lib/auth";
import { BarberShell } from "@/components/BarberShell";

export const dynamic = "force-dynamic";

export default async function BarberPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const barber = await getAuthenticatedBarber();
  if (!barber) {
    redirect("/barber/login");
  }

  return <BarberShell barber={barber}>{children}</BarberShell>;
}
