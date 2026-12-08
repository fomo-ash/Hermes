"use client";

import { useState } from "react";
import { FileText, FolderKanban, Library, MessageCircle } from "lucide-react";

const views = [
  {
    title: "Chat",
    heading: "Start with a conversation.",
    detail:
      "Send a direct message, or bring the right teammates into a group chat.",
    icon: MessageCircle,
    entries: [
      {
        title: "Design group",
        body: "The review is ready. Can we go through the first draft?",
      },
      { title: "Morgan", body: "I'll bring the notes from yesterday." },
      { title: "Sasha", body: "I can share the latest screens in the group." },
    ],
  },
  {
    title: "Projects",
    heading: "See where the work stands.",
    detail:
      "Scan progress and project stages without digging through a conversation.",
    icon: FolderKanban,
    entries: [
      { title: "Website redesign", body: "In motion", progress: 65 },
      { title: "Research sprint", body: "Scoping", progress: 20 },
      { title: "Permissions update", body: "On hold", progress: 45 },
    ],
  },
  {
    title: "Knowledge",
    heading: "Keep the answers close.",
    detail:
      "Give team documents and useful references a home you can return to.",
    icon: Library,
    entries: [
      { title: "Team handbook", body: "How we work" },
      { title: "Design system", body: "Patterns and components" },
      { title: "Launch checklist", body: "What to review before shipping" },
    ],
  },
] as const;

export function WorkspaceTour() {
  const [selected, setSelected] = useState(0);
  const view = views[selected] ?? views[0];

  return (
    <section
      id="workspace-features"
      className="experience-tour"
      aria-labelledby="tour-title"
    >
      <h2 id="tour-title">Take the workspace for a spin.</h2>
      <div className="tour-layout">
        <div className="tour-copy">
          <div
            role="group"
            aria-label="Preview a workspace view"
            className="tour-choices"
          >
            {views.map(({ title, icon: Icon }, index) => (
              <button
                key={title}
                type="button"
                aria-pressed={selected === index}
                aria-controls="tour-preview"
                onClick={() => setSelected(index)}
              >
                <Icon size={16} aria-hidden="true" /> {title}
              </button>
            ))}
          </div>
          <div aria-live="polite">
            <h3>{view.heading}</h3>
            <p>{view.detail}</p>
          </div>
        </div>
        <div className="tour-preview" id="tour-preview" data-view={view.title}>
          <div className="tour-preview-head">
            <view.icon size={19} aria-hidden="true" />
            <strong>{view.title}</strong>
            <small>Sample workspace</small>
          </div>
          <ul>
            {view.entries.map((entry) => (
              <li key={entry.title}>
                <span className="tour-item-icon" aria-hidden="true">
                  <FileText size={17} />
                </span>
                <div>
                  <strong>{entry.title}</strong>
                  <p>{entry.body}</p>
                  {"progress" in entry && (
                    <progress
                      max={100}
                      value={entry.progress}
                      aria-label={entry.title + " progress"}
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
