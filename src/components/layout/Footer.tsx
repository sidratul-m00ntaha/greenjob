import Link from "next/link";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="relative overflow-hidden bg-deep text-white">
      {/* geometric circle decorations, low opacity per brand guideline */}
      <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full border-[24px] border-lime/10" aria-hidden="true" />
      <div className="pointer-events-none absolute -bottom-32 -left-16 h-64 w-64 rounded-full bg-lime/5" aria-hidden="true" />

      <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <Logo dark />
            <p className="mt-4 max-w-sm text-sm font-light text-white/70">
              Leading for a green world. GreenJob connects talent with
              organizations building a sustainable future — from renewable
              energy to conservation.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-lime">
              Explore
            </h3>
            <ul className="mt-4 space-y-2 text-sm text-white/80">
              <li><Link href="/jobs" className="transition-colors hover:text-lime">Find Jobs</Link></li>
              <li><Link href="/timeline" className="transition-colors hover:text-lime">Deadline Timeline</Link></li>
              <li><Link href="/dashboard" className="transition-colors hover:text-lime">Opportunity Dashboard</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-lime">
              For Employers
            </h3>
            <ul className="mt-4 space-y-2 text-sm text-white/80">
              <li><Link href="/admin" className="transition-colors hover:text-lime">Post a Job</Link></li>
              <li><Link href="/admin" className="transition-colors hover:text-lime">Manage Listings</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-white/50 sm:flex-row">
          <p>© {new Date().getFullYear()} Green Lead. All rights reserved.</p>
          <p className="font-semibold text-lime">Leading for a green world</p>
        </div>
      </div>
    </footer>
  );
}
