import Link from "next/link";

export function Hero() {
  return (
    <section className="relative overflow-hidden bg-deep">
      {/* geometric circular decorations inspired by logo shapes */}
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full border-[32px] border-lime/10" aria-hidden="true" />
      <div className="pointer-events-none absolute -bottom-40 right-[-8rem] h-[28rem] w-[28rem] rounded-full border-[40px] border-sea/15" aria-hidden="true" />
      <div className="pointer-events-none absolute right-1/4 top-10 h-6 w-6 rounded-full bg-lime/60" aria-hidden="true" />
      <div className="pointer-events-none absolute bottom-16 left-1/4 h-3 w-3 rounded-full bg-reef/50" aria-hidden="true" />

      <div className="relative mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8 lg:py-32">
        <div className="max-w-3xl">
          <p className="inline-flex items-center gap-2 rounded-full border border-lime/30 bg-lime/10 px-4 py-1.5 text-sm font-medium text-lime">
            <span className="live-dot h-2 w-2 rounded-full bg-lime" />
            Leading for a green world
          </p>

          <h1 className="mt-6 text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">
            Find work that helps the{" "}
            <span className="text-lime">planet</span> work.
          </h1>

          <p className="mt-6 max-w-xl text-lg font-light text-white/70">
            GreenJob connects you with careers in renewable energy, climate,
            conservation, and sustainability — updated in real time as new
            opportunities open.
          </p>

          <div className="mt-10 flex flex-wrap gap-4">
            <Link
              href="/jobs"
              className="rounded-full bg-lime px-8 py-3.5 text-base font-semibold text-deep transition-transform hover:scale-105"
            >
              Explore Green Jobs
            </Link>
            <Link
              href="/timeline"
              className="rounded-full border border-white/25 px-8 py-3.5 text-base font-semibold text-white transition-colors hover:border-lime hover:text-lime"
            >
              View Deadlines
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
