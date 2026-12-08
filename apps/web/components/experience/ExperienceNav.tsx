import Link from "next/link";
import { Aperture } from "lucide-react";
import type { ReactNode } from "react";

export function ExperienceNav({
  children,
  games = false,
  tour = false,
}: {
  children?: ReactNode;
  games?: boolean;
  tour?: boolean;
}) {
  return (
    <header className="experience-nav">
      <Link href="/" className="experience-brand">
        <Aperture size={24} strokeWidth={1.75} aria-hidden="true" />
        Hermes
      </Link>
      <nav aria-label="Main navigation" className="experience-links">
        {tour && <a href="#workspace-features">Tour</a>}
        <Link href="/games" aria-current={games ? "page" : undefined}>
          Games
        </Link>
        {children ?? <Link href="/login">Sign in</Link>}
      </nav>
    </header>
  );
}
