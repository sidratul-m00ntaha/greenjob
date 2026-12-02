
import Link from "next/link";

import { Hero } from "@/components/home/Hero";
import { HomeStats } from "@/components/home/HomeStats";
import { LatestJobs } from "@/components/home/LatestJobs";
import { JOB_CATEGORIES } from "@/lib/types";

// Category colours follow GreenPath's existing visual theme.
const categoryAccents = [
  "bg-plant text-forest",
  "bg-salt text-sea",
  "bg-dirt text-soil",
  "bg-leaf/25 text-forest",
  "bg-sea/15 text-sea",
  "bg-forest/10 text-forest",
  "bg-reef/20 text-sea",
  "bg-sun/15 text-sun",
  "bg-sand/35 text-soil",
  "bg-reef/12 text-sea",
];

export default function HomePage() {
  return (
    <main>
      {/* Main homepage introduction */}
      <Hero />

      {/* Live job statistics */}
      <HomeStats />

      {/* Recently published jobs */}
      <LatestJobs />

      {/* Browse opportunities by sustainability sector */}
      <section className="bg-dirt/25">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">

          {/* Section heading */}
          <div className="max-w-2xl">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-forest">
              Explore Your Interests
            </p>

            <h2 className="text-3xl font-bold tracking-tight text-deep sm:text-4xl">
              Find Your Place in the
              <span className="text-forest">
                {" "}Green Economy
              </span>
            </h2>

            <p className="mt-4 text-base leading-relaxed text-deep/65">
              Passionate about clean energy, wildlife,
              climate action or sustainable business?
              Explore opportunities in the fields
              that matter to you.
            </p>
          </div>

          {/* Job category cards */}
          <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-5">

            {JOB_CATEGORIES.map((category, index) => (
              <Link
                key={category}
                href={`/jobs?category=${encodeURIComponent(category)}`}
                aria-label={`Browse ${category} jobs`}
                className={`group flex min-h-28 items-center justify-between gap-3 rounded-2xl p-5 text-sm font-semibold leading-relaxed transition-all duration-200 hover:-translate-y-1 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest sm:min-h-32 sm:text-base ${
                  categoryAccents[
                    index % categoryAccents.length
                  ]
                }`}
              >
                <span>{category}</span>

                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="shrink-0 opacity-60 transition-transform group-hover:translate-x-1 group-hover:opacity-100"
                >
                  <path d="M5 12h14" />
                  <path d="m12 5 7 7-7 7" />
                </svg>
              </Link>
            ))}

          </div>

          {/* Link to browse all opportunities */}
          <div className="mt-10 flex justify-center">
            <Link
              href="/jobs"
              className="inline-flex items-center gap-2 text-sm font-semibold text-forest transition-colors hover:text-deep"
            >
              View All Opportunities
              <span aria-hidden="true">→</span>
            </Link>
          </div>

        </div>
      </section>
    </main>
  );
}
