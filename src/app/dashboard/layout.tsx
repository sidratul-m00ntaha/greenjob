
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Protect the Opportunity Dashboard.
 *
 * Only authenticated GreenPath users can
 * access this page.
 */
export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const supabase = await createClient();

  // Verify the current user with Supabase Auth.
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  // Guests must sign in before viewing the dashboard.
  if (error || !user) {
    redirect("/login?next=/dashboard");
  }

  // Authenticated users can access the dashboard.
  return <>{children}</>;
}
