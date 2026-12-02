
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const access = await requireAdmin();

  // Visitors must sign in first.
  if (!access.authorized && access.status === 401) {
    redirect("/login?next=/admin");
  }

  // Signed-in users without admin privileges
  // return to their normal dashboard.
  if (!access.authorized && access.status === 403) {
    redirect("/dashboard");
  }

  // Do not allow access when permission verification fails.
  if (!access.authorized) {
    throw new Error("Unable to verify administrator access");
  }

  return <>{children}</>;
}
