
import Link from "next/link";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="relative overflow-hidden bg-deep text-white">
      {/* Subtle decorative background elements */}
      <div
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full border-[24px] border-lime/10"
        aria-hidden="true"
      />

      <div
        className="pointer-events-none absolute -bottom-32 -left-16 h-64 w-64 rounded-full bg-lime/5"
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">

          {/* GreenPath brand information */}
          <div className="md:col-span-2">
            <Logo dark />

            <p className="mt-4 max-w-sm text-sm leading-7 text-white/70">
              Your next opportunity could make a difference.
              Explore careers in clean energy, climate action,
              conservation and sustainability with GreenPath.
            </p>
          </div>

          {/* Public website navigation */}
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-lime">
              Explore
            </h3>

            <ul className="mt-5 space-y-3 text-sm text-white/75">
              <li>
                <Link
                  href="/jobs"
                  className="transition-colors hover:text-lime"
                >
                  Find Jobs
                </Link>
              </li>

              <li>
                <Link
                  href="/timeline"
                  className="transition-colors hover:text-lime"
                >
                  Application Deadlines
                </Link>
              </li>

              <li>
                <Link
                  href="/dashboard"
                  className="transition-colors hover:text-lime"
                >
                  Opportunity Dashboard
                </Link>
              </li>
            </ul>
          </div>

          {/* User account navigation */}
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-lime">
              Get Started
            </h3>

            <ul className="mt-5 space-y-3 text-sm text-white/75">
              <li>
                <Link
                  href="/signup"
                  className="transition-colors hover:text-lime"
                >
                  Create a Free Account
                </Link>
              </li>

              <li>
                <Link
                  href="/login"
                  className="transition-colors hover:text-lime"
                >
                  Sign In
                </Link>
              </li>

              <li>
                <Link
                  href="/account"
                  className="transition-colors hover:text-lime"
                >
                  My Account
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Copyright and organization motto */}
        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-white/50 sm:flex-row">
          <p>
            © {new Date().getFullYear()} Green Lead.
            All rights reserved.
          </p>

          <p className="font-semibold text-lime">
            Leading for a green world
          </p>
        </div>
      </div>
    </footer>
  );
}
