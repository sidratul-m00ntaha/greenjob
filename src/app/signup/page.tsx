
"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

/**
 * Accept only internal GreenPath redirect paths.
 */
function getSafeNext(value: string | null): string {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    /[\u0000-\u001F\u007F]/.test(value)
  ) {
    return "/jobs";
  }

  try {
    const url = new URL(value, window.location.origin);

    if (url.origin !== window.location.origin) {
      return "/jobs";
    }

    return url.pathname + url.search + url.hash;
  } catch {
    return "/jobs";
  }
}

export default function SignupPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Password visibility controls.
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  // Guest application limit information.
  const [applicationLimitReached, setApplicationLimitReached] =
    useState(false);

  const [nextPath, setNextPath] = useState("/jobs");

  // Read redirect information only in the browser.
  useEffect(() => {
    const params = new URLSearchParams(
      window.location.search
    );

    setApplicationLimitReached(
      params.get("reason") === "application-limit"
    );

    setNextPath(getSafeNext(params.get("next")));
  }, []);

  // Preserve the intended page when linking to login.
  const loginHref =
    applicationLimitReached
      ? `/login?next=${encodeURIComponent(nextPath)}`
      : "/login";

  async function handleSignup(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (loading) return;

    setError("");

    if (!name.trim()) {
      setError("Please enter your full name.");
      return;
    }

    if (password.length < 8) {
      setError(
        "Password must contain at least 8 characters."
      );
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();

      const { error: signupError } =
        await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: name.trim(),
            },
            emailRedirectTo:
              `${window.location.origin}/auth/callback`,
          },
        });

      if (signupError) {
        setError(signupError.message);
        return;
      }

      setSuccess(true);
    } catch {
      setError(
        "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-[80vh] bg-salt/20 px-4 py-16">
      <div className="mx-auto max-w-md rounded-3xl border border-deep/10 bg-white p-8 shadow-sm">

        {/* GreenPath branding */}
        <div className="mb-6 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-plant">
            <span className="text-2xl font-bold text-forest">
              G
            </span>
          </div>

          <h1 className="text-3xl font-bold text-deep">
            {applicationLimitReached
              ? "Keep Exploring with GreenPath"
              : "Join GreenPath"}
          </h1>

          <p className="mt-2 text-sm text-deep/60">
            {applicationLimitReached
              ? "Create a free account to access more opportunities."
              : "Create your account and explore green opportunities."}
          </p>
        </div>

        {/* Five-job guest limit notification */}
        {applicationLimitReached && !success && (
          <div
            role="status"
            className="mb-6 rounded-2xl border border-green-200 bg-green-50 p-5"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-forest">
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 3v18M3 12h18" />
                </svg>
              </div>

              <div>
                <h2 className="text-base font-semibold text-forest">
                  Your Free Preview Is Complete
                </h2>

                <p className="mt-2 text-sm leading-6 text-deep/75">
                  You&apos;ve opened application links
                  for five different jobs. Create a
                  free account to explore unlimited
                  application links.
                </p>

                <p className="mt-2 text-xs font-medium text-forest">
                  Free registration. No payment required.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Successful registration */}
        {success ? (
          <div
            role="status"
            className="rounded-xl bg-plant p-5 text-center"
          >
            <h2 className="font-semibold text-forest">
              Check Your Email!
            </h2>

            <p className="mt-2 text-sm text-deep">
              Please check your inbox for a
              verification link to activate your
              GreenPath account.
            </p>

            {applicationLimitReached && (
              <p className="mt-3 text-sm text-deep/70">
                Once your account is verified,
                sign in to access application links
                without the guest limit.
              </p>
            )}

            <p className="mt-3 text-xs text-deep/60">
              If you already have an account,
              you can sign in instead.
            </p>

            <Link
              href={loginHref}
              className="mt-5 inline-block font-semibold text-forest underline"
            >
              Go to Login
            </Link>
          </div>
        ) : (
          <form
            onSubmit={handleSignup}
            className="space-y-5"
          >

            {/* Error message */}
            {error && (
              <div
                role="alert"
                className="rounded-xl bg-canyon/10 p-3 text-sm text-canyon"
              >
                {error}
              </div>
            )}

            {/* Full name */}
            <div>
              <label
                htmlFor="fullName"
                className="mb-2 block text-sm font-medium text-deep"
              >
                Full Name
              </label>

              <input
                id="fullName"
                type="text"
                required
                maxLength={120}
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your full name"
                className="w-full rounded-xl border border-deep/20 px-4 py-3 text-deep outline-none focus:border-forest"
              />
            </div>

            {/* Email */}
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
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-deep/20 px-4 py-3 text-deep outline-none focus:border-forest"
              />
            </div>

            {/* Password */}
            <div>
              <label
                htmlFor="password"
                className="mb-2 block text-sm font-medium text-deep"
              >
                Password
              </label>

              <div className="flex items-center rounded-xl border border-deep/20 bg-white focus-within:border-forest focus-within:ring-2 focus-within:ring-lime/20">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) =>
                    setPassword(e.target.value)
                  }
                  placeholder="At least 8 characters"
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

            {/* Confirm password */}
            <div>
              <label
                htmlFor="confirmPassword"
                className="mb-2 block text-sm font-medium text-deep"
              >
                Confirm Password
              </label>

              <div className="flex items-center rounded-xl border border-deep/20 bg-white focus-within:border-forest focus-within:ring-2 focus-within:ring-lime/20">
                <input
                  id="confirmPassword"
                  type={
                    showConfirmPassword ? "text" : "password"
                  }
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) =>
                    setConfirmPassword(e.target.value)
                  }
                  placeholder="Confirm your password"
                  className="min-w-0 flex-1 rounded-xl bg-transparent px-4 py-3 text-deep outline-none"
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowConfirmPassword(
                      (previous) => !previous
                    )
                  }
                  aria-label={
                    showConfirmPassword
                      ? "Hide confirmation password"
                      : "Show confirmation password"
                  }
                  aria-pressed={showConfirmPassword}
                  className="shrink-0 px-4 py-3 text-sm font-semibold text-forest hover:text-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
                >
                  {showConfirmPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            {/* Create account */}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-lime px-6 py-3 font-semibold text-deep transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading
                ? "Creating Account..."
                : "Create Free Account"}
            </button>

            {/* Existing users */}
            <p className="text-center text-sm text-deep/60">
              Already have an account?{" "}
              <Link
                href={loginHref}
                className="font-semibold text-forest hover:underline"
              >
                Sign In
              </Link>
            </p>
          </form>
        )}
      </div>
    </main>
  );
}
