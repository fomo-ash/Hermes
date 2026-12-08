import { OrbitArt } from "./OrbitArt";

export function GamesHall() {
  return (
    <section className="games-hall" aria-labelledby="games-title">
      <div>
        <h1 id="games-title">Games</h1>
        <p>
          No games are available yet. This space will hold game collections as
          they’re added.
        </p>
      </div>
      <OrbitArt games />
    </section>
  );
}
