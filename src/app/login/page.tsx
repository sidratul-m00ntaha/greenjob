
"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

function getSafeRedirect(): string {
  const fallback = "/account";

  const params = new URLSearchParams(
    window.location.search
  );

  const requested = params.get("next");

  if (
    !requested ||
    !requested.startsWith("/") ||
    requested.startsWith("//") ||
    requested.includes("\\")
  ) {
    return fallback;
  }

  try {
    const destination = new URL(
      requested,
      window.location.origin
    );

    if (destination.origin !== window.location.origin) {
      return fallback;
    }

    return (
      destination.pathname +
      destination.search +
      destination.hash
    );
  } catch {
    return fallback;
  }
}

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (loading) return;

    setError("");
    setLoading(true);

    try {
      const supabase = createClient();

      const { error: loginError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (loginError) {
        setError(
          "Unable to sign in. Check your credentials and verify your email."
        );
        return;
      }

      const destination = getSafeRedirect();

      router.replace(destination);
      router.refresh();
    } catch {
      setError(
        "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-[80vh] bg-gray-50 px-4 py-16">
      <div className="mx-auto max-w-md rounded-3xl border border-gray-200 bg-white p-8 shadow-sm">

        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-lime">
            <span className="text-2xl font-bold text-deep">
              G
            </span>
          </div>

          <h1 className="text-3xl font-bold text-deep">
            Welcome Back
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Sign in to your GreenPath account
          </p>
        </div>

        <form
          onSubmit={handleLogin}
          className="space-y-5"
        >
          {error && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 p-3 text-sm text-red-600"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="email"
              className="mb-2 block text-sm font-medium text-deep"
            >
              Email Address
            </label>

            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) =>
                setEmail(event.target.value)
              }
              placeholder="you@example.com"
              className="w-full rounded-xl border border-gray-300 px-4 py-3 text-deep outline-none focus:border-green-600"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-2 block text-sm font-medium text-deep"
            >
              Password
            </label>

            <div className="flex items-center rounded-xl border border-gray-300 bg-white focus-within:border-green-600">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(event) =>
                  setPassword(event.target.value)
                }
                placeholder="Enter your password"
                className="min-w-0 flex-1 rounded-xl bg-transparent px-4 py-3 text-deep outline-none"
              />

              <button
                type="button"
                onClick={() =>
                  setShowPassword((previous) => !previous)
                }
                aria-label={
                  showPassword
                    ? "Hide password"
                    : "Show password"
                }
                aria-pressed={showPassword}
                className="shrink-0 px-4 py-3 text-sm font-semibold text-forest hover:text-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-lime px-6 py-3 font-semibold text-deep transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>

          <p className="text-center text-sm text-gray-500">
            Don&apos;t have an account?{" "}
            <Link
              href="/signup"
              className="font-semibold text-green-700 hover:underline"
            >
              Create Account
            </Link>
          </p>
        </form>
      </div>
    </main>
  );
}
