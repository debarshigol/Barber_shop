import { redirect } from "next/navigation";
import { getAuthenticatedOwner } from "@/lib/auth";
import { AdminShell } from "@/components/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const owner = await getAuthenticatedOwner();
  if (!owner) {
    redirect("/admin/login");
  }

  return <AdminShell owner={owner}>{children}</AdminShell>;
}
