import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { AdminShell } from "@/components/AdminShell";
import { MediaManagerClient } from "@/components/MediaManagerClient";

export const dynamic = "force-dynamic";

export default async function AdminMediaPage() {
  const session = await getAdminSession();
  if (!session) redirect("/login");
  if (session.role !== "SUPER_ADMIN") redirect("/");

  return (
    <AdminShell user={{ email: session.email, role: session.role }}>
      <MediaManagerClient />
    </AdminShell>
  );
}
