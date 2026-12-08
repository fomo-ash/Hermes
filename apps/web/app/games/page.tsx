import type { Metadata } from "next";
import { ExperienceNav } from "../../components/experience/ExperienceNav";
import { GamesHall } from "../../components/experience/GamesHall";

export const metadata: Metadata = { title: "Games | Hermes" };

export default function GamesPage() {
  return (
    <div className="experience-page">
      <ExperienceNav games />
      <main className="experience-container">
        <GamesHall />
      </main>
    </div>
  );
}
