import Link from "next/link";
import { Hero } from "@/components/home/Hero";
import { HomeStats } from "@/components/home/HomeStats";
import { FeaturedJobs } from "@/components/home/FeaturedJobs";
import { JOB_CATEGORIES } from "@/lib/types";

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
    <>
      <Hero />
      <HomeStats />
      <FeaturedJobs />

      {/* Categories */}
      <section className="bg-dirt/25">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-semibold tracking-tight text-deep">
            Browse by category
          </h2>
          <p className="mt-2 font-light text-deep/60">
            Every shade of green work, in one place.
          </p>
          <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {JOB_CATEGORIES.map((category, i) => (
              <Link
                key={category}
                href={`/jobs?category=${encodeURIComponent(category)}`}
                className={`rounded-2xl px-4 py-5 text-sm font-semibold transition-transform hover:-translate-y-1 ${categoryAccents[i % categoryAccents.length]}`}
              >
                {category}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Call to action */}
      <section className="relative overflow-hidden bg-deep">
        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full border-[28px] border-lime/10" aria-hidden="true" />
        <div className="relative mx-auto flex max-w-7xl flex-col items-center px-4 py-20 text-center sm:px-6 lg:px-8">
          <h2 className="max-w-2xl text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Hiring for a greener future?
          </h2>
          <p className="mt-4 max-w-xl font-light text-white/70">
            Post your openings on GreenJob and reach candidates who care about
            impact — listings go live for every visitor instantly.
          </p>
          <Link
            href="/admin"
            className="mt-8 rounded-full bg-lime px-8 py-3.5 text-base font-semibold text-deep transition-transform hover:scale-105"
          >
            Post a Job
          </Link>
        </div>
      </section>
    </>
  );
}
