import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { AdminShell } from "@/components/AdminShell";
import { ProductEditorForm } from "@/components/ProductEditorForm";

export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  const session = await getAdminSession();
  if (!session) redirect("/login");

  const cdnBaseUrl = process.env.MEDIA_CDN_BASE_URL || "";

  return (
    <AdminShell user={{ email: session.email, role: session.role }}>
      <ProductEditorForm cdnBaseUrl={cdnBaseUrl} />
    </AdminShell>
  );
}
