
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);

  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const code = url.searchParams.get("code");

  // Never trust arbitrary redirect destinations.
  const loginUrl = new URL("/login", url.origin);

  if (!((tokenHash && type === "email") || code)) {
    loginUrl.searchParams.set("verification", "invalid");
    return NextResponse.redirect(loginUrl);
  }

  try {
    const supabase = await createClient();

    let error;

    if (tokenHash && type === "email") {
      // Email confirmation using a token hash
      const result = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: "email",
      });

      error = result.error;
    } else if (code) {
      // Support existing PKCE code exchange
      const result = await supabase.auth.exchangeCodeForSession(code);
      error = result.error;
    }

    loginUrl.searchParams.set(
      "verification",
      error ? "failed" : "success"
    );
  } catch {
    loginUrl.searchParams.set("verification", "failed");
  }

  const response = NextResponse.redirect(loginUrl);
  response.headers.set("Cache-Control", "no-store");

  return response;
}
