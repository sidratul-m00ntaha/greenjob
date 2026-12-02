
import { createClient } from "@/lib/supabase/server";

type SupabaseServerClient = Awaited<
  ReturnType<typeof createClient>
>;

export type AdminAccessResult =
  | {
      authorized: true;
      userId: string;
      supabase: SupabaseServerClient;
    }
  | {
      authorized: false;
      status: 401 | 403 | 500;
      error: string;
    };

/**
 * Verify that the current request belongs to
 * an authenticated GreenPath administrator.
 *
 * GreenPath uses one administrator role: "admin".
 *
 * All privileged API routes must call this
 * function before performing protected actions.
 */
export async function requireAdmin(): Promise<AdminAccessResult> {
  try {
    const supabase = await createClient();

    // 1. Verify the authenticated user.
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return {
        authorized: false,
        status: 401,
        error: "Authentication required",
      };
    }

    // 2. Require a verified email.
    if (!user.email_confirmed_at) {
      return {
        authorized: false,
        status: 403,
        error: "Email verification required",
      };
    }

    // 3. Retrieve the user's role from Supabase.
    const { data: profile, error: profileError } =
      await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

    if (profileError) {
      console.error(
        "Admin role lookup failed:",
        profileError.message
      );

      return {
        authorized: false,
        status: 500,
        error: "Unable to verify account permissions",
      };
    }

    // 4. Allow the "admin" role only.
    if (profile?.role !== "admin") {
      return {
        authorized: false,
        status: 403,
        error: "Administrator access required",
      };
    }

    // 5. Return the verified admin identity.
    return {
      authorized: true,
      userId: user.id,
      supabase,
    };
  } catch (error) {
    console.error("Admin authorization failed:", error);

    return {
      authorized: false,
      status: 500,
      error: "Unable to verify account permissions",
    };
  }
}
