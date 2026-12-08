import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { ExperienceNav } from "../components/experience/ExperienceNav";
import { GamesCard } from "../components/experience/GamesCard";
import { OrbitArt } from "../components/experience/OrbitArt";
import { WorkspaceTour } from "../components/experience/WorkspaceTour";

export default function Home() {
  return (
    <div className="experience-page">
      <ExperienceNav tour />
      <main className="experience-container">
        <section className="experience-hero">
          <div className="experience-hero-copy">
            <h1>
              Your team.
              <br />
              <em>In motion.</em>
            </h1>
            <p>
              Move from a conversation to a project or a team document with a
              turn of the Hermes wheel.
            </p>
            <div className="experience-actions">
              <Link href="/workspaces" className="experience-button">
                Open workspace <ArrowUpRight size={18} aria-hidden="true" />
              </Link>
              <a href="#workspace-features" className="experience-text-link">
                Explore Hermes <ArrowDown size={16} aria-hidden="true" />
              </a>
            </div>
          </div>
          <OrbitArt />
        </section>

        <WorkspaceTour />

        <section className="experience-start" aria-labelledby="start-title">
          <div>
            <h2 id="start-title">Make a space for your team.</h2>
            <p>
              Sign in to create a workspace, or join an existing one with an
              invite code.
            </p>
            <Link href="/workspaces" className="experience-button">
              Go to workspaces <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <div className="experience-answers">
            <details>
              <summary>How does the wheel work?</summary>
              <p>
                Drag or swipe the wheel to rotate. You can also select a view
                directly, use the arrow keys, or open All views.
              </p>
            </details>
            <details>
              <summary>Can I switch between teams?</summary>
              <p>
                Open the workspace menu from the top bar to switch teams. Your
                workspace picker lists every space you belong to.
              </p>
            </details>
          </div>
        </section>

        <GamesCard />
      </main>
    </div>
  );
}
