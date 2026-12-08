import Link from "next/link";

interface SectionTab {
  href: string;
  label: string;
  current: boolean;
}

export function SectionTabs({
  label,
  items,
}: {
  label: string;
  items: SectionTab[];
}) {
  return (
    <nav
      aria-label={label}
      className="flex min-w-0 flex-wrap items-center gap-1"
    >
      {items.map(({ href, label, current }) => (
        <Link
          key={href}
          href={href}
          aria-current={current ? "page" : undefined}
          className={`inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-medium transition-colors ${current ? "bg-accent-wash text-accent-ink" : "text-graphite hover:bg-wash hover:text-ink"}`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
