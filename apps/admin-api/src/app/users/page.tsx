import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { AdminShell } from "@/components/AdminShell";
import { UsersManagerClient } from "@/components/UsersManagerClient";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const session = await getAdminSession();
  if (!session) redirect("/login");
  if (session.role !== "SUPER_ADMIN") redirect("/");

  return (
    <AdminShell user={{ email: session.email, role: session.role }}>
      <UsersManagerClient />
    </AdminShell>
  );
}
