
import Link from "next/link";

/**
 * Green Lead brand mark:
 * - Lightbulb-inspired dot represents ideas.
 * - Person represents people and opportunity.
 * - Leaf represents nature and sustainability.
 */
export function Logo({ dark = false }: { dark?: boolean }) {
  const textColor = dark ? "text-white" : "text-deep";

  return (
    <Link
      href="/"
      className="flex items-center gap-2.5"
      aria-label="GreenPath home"
    >
      <svg
        width="36"
        height="36"
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        {/* Idea dot */}
        <circle
          cx="20"
          cy="8"
          r="5"
          fill="#37E813"
        />

        {/* Person body */}
        <path
          d="M20 15c-6 0-10 4.5-10 11v6h6v-6c0-2.8 1.6-5 4-5s4 2.2 4 5v6h6v-6c0-6.5-4-11-10-11z"
          fill={dark ? "#FFFFFF" : "#0E003F"}
        />

        {/* Leaf arc */}
        <path
          d="M33 6c-4.5.3-7.5 3-8.2 7 4.5-.3 7.6-3 8.2-7z"
          fill="#37E813"
        />
      </svg>

      <span
        className={`text-xl font-bold tracking-tight ${textColor}`}
      >
        Green<span className="text-lime">Path</span>
      </span>
    </Link>
  );
}
