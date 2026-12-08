import Link from "next/link";
import { ArrowUpRight, Gamepad2 } from "lucide-react";

export function GamesCard() {
  return (
    <section
      className="experience-games"
      id="games"
      aria-labelledby="games-card-title"
    >
      <div>
        <Gamepad2
          className="mb-3 text-accent-ink"
          size={24}
          aria-hidden="true"
        />
        <h2 id="games-card-title">Games</h2>
        <p>
          Room for quick breaks between projects. No games are available yet.
        </p>
      </div>
      <Link href="/games" className="experience-text-link">
        Visit Games <ArrowUpRight size={17} aria-hidden="true" />
      </Link>
    </section>
  );
}
