import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { AdminShell } from "@/components/AdminShell";
import { JobsMonitorClient } from "@/components/JobsMonitorClient";

export const dynamic = "force-dynamic";

export default async function AdminJobsPage() {
  const session = await getAdminSession();
  if (!session) redirect("/login");

  return (
    <AdminShell user={{ email: session.email, role: session.role }}>
      <JobsMonitorClient />
    </AdminShell>
  );
}
