
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";

function errorResponse(message: string, status: number) {
  return NextResponse.json(
    { error: message },
    { status }
  );
}

function validEmail(email: string): boolean {
  return (
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}

/**
 * GET /api/admin/users
 *
 * Return the current administrators.
 */
export async function GET() {
  const access = await requireAdmin();

  if (!access.authorized) {
    return errorResponse(access.error, access.status);
  }

  try {
    const { data, error } = await access.supabase.rpc(
      "greenpath_list_admins"
    );

    if (error) {
      console.error("Admin list failed:", error);
      return errorResponse(
        "Unable to load administrators",
        500
      );
    }

    return NextResponse.json(
      { admins: data ?? [] },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Admin list error:", error);

    return errorResponse(
      "Unable to load administrators",
      500
    );
  }
}

/**
 * Shared handler for granting and revoking
 * administrator access.
 */
async function changeAdmin(
  request: NextRequest,
  action: "grant" | "revoke"
) {
  const access = await requireAdmin();

  if (!access.authorized) {
    return errorResponse(access.error, access.status);
  }

  // Reject requests originating from another website.
  const origin = request.headers.get("origin");

  if (origin && origin !== request.nextUrl.origin) {
    return errorResponse("Invalid request origin", 403);
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    !("email" in body) ||
    typeof body.email !== "string"
  ) {
    return errorResponse(
      "A valid email address is required",
      400
    );
  }

  const email = body.email.trim().toLowerCase();

  if (!validEmail(email)) {
    return errorResponse(
      "Invalid email address",
      400
    );
  }

  try {
    /*
     * This PostgreSQL function must independently
     * verify administrator permissions.
     *
     * It will also enforce:
     * - Verified target account
     * - No self-revocation
     * - At least one remaining administrator
     */
    const { error } = await access.supabase.rpc(
      "greenpath_manage_admin",
      {
        p_action: action,
        p_email: email,
      }
    );

    if (error) {
      console.error("Admin role change failed:", error);

      if (error.code === "P0001") {
        return errorResponse(error.message, 400);
      }

      return errorResponse(
        "Unable to update administrator access",
        500
      );
    }

    return NextResponse.json(
      {
        ok: true,
        message:
          action === "grant"
            ? "Administrator access granted"
            : "Administrator access revoked",
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Admin management error:", error);

    return errorResponse(
      "Unable to update administrator access",
      500
    );
  }
}

/**
 * POST /api/admin/users
 *
 * Grant admin access to an existing user.
 */
export async function POST(request: NextRequest) {
  return changeAdmin(request, "grant");
}

/**
 * DELETE /api/admin/users
 *
 * Remove admin privileges without
 * deleting the user's account.
 */
export async function DELETE(request: NextRequest) {
  return changeAdmin(request, "revoke");
}
