import type { JobCategory, JobStatus } from "@/lib/types";

const statusStyles: Record<JobStatus, { label: string; className: string }> = {
  new: { label: "New", className: "bg-plant text-forest" },
  active: { label: "Active", className: "bg-salt text-sea" },
  expiring: { label: "Expiring soon", className: "bg-sun/15 text-sun" },
  expired: { label: "Expired", className: "bg-stone/40 text-deep/50" },
};

export function StatusBadge({ status }: { status: JobStatus }) {
  const { label, className } = statusStyles[status];
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${className}`}>
      {label}
    </span>
  );
}

/** Secondary palette per category, per brand guideline ("use secondary colors for badges"). */
const categoryStyles: Record<JobCategory, string> = {
  "Renewable Energy": "bg-plant text-forest",
  "Climate & Carbon": "bg-salt text-sea",
  "Sustainable Agriculture": "bg-dirt text-soil",
  "Green Building": "bg-leaf/20 text-forest",
  "Environmental Policy": "bg-sea/15 text-sea",
  "Conservation & Biodiversity": "bg-forest/10 text-forest",
  "Circular Economy": "bg-reef/20 text-sea",
  "Clean Transport": "bg-sun/12 text-sun",
  "ESG & Green Finance": "bg-sand/30 text-soil",
  "Water & Sanitation": "bg-reef/15 text-sea",
};

export function CategoryBadge({ category }: { category: JobCategory }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${categoryStyles[category] ?? "bg-plant text-forest"}`}>
      {category}
    </span>
  );
}

export function TypeBadge({ type }: { type: string }) {
  return (
    <span className="inline-flex items-center rounded-full border border-deep/10 px-2.5 py-1 text-xs font-medium text-deep/70">
      {type}
    </span>
  );
}
