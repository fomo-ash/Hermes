import { WorkspaceTitle } from "../../../../components/layout/WorkspaceTitle";
import { SectionTabs } from "../../../../components/layout/SectionTabs";

export default async function InboxPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string | string[] }>;
}) {
  const messages = [
    {
      id: 1,
      sender: "Harshit Mehta",
      subject: "Task assigned: Implement authentication flow",
      preview:
        "I've assigned you NEX-102 to work on implementing the authentication flow for the web app.",
      time: "18 minutes ago",
      unread: true,
      assignedToMe: true,
    },
    {
      id: 2,
      sender: "Sarah Chen",
      subject: "Design review: New landing page",
      preview:
        "Hey! The new landing page design is ready for review. Can you take a look and provide feedback?",
      time: "2 hours ago",
      unread: true,
    },
    {
      id: 3,
      sender: "John Park",
      subject: "PR Review: API refactoring",
      preview:
        "I've submitted a PR for the API refactoring. Would appreciate your feedback on the implementation.",
      time: "4 hours ago",
      unread: false,
    },
    {
      id: 4,
      sender: "Emma Wilson",
      subject: "Q3 Growth Campaign Update",
      preview:
        "Updated the campaign tracker with the latest metrics. Check it out when you get a chance!",
      time: "Yesterday",
      unread: false,
    },
    {
      id: 5,
      sender: "Ashutosh Verma",
      subject: "Database migration complete",
      preview:
        "The database migration to the new schema has been completed successfully. All systems operational.",
      time: "2 days ago",
      unread: false,
    },
  ];

  const { filter } = await searchParams;
  const selected =
    filter === "unread" || filter === "assigned" ? filter : "all";
  const unread = messages.filter((message) => message.unread).length;
  const visibleMessages = messages.filter((message) => {
    if (selected === "unread") return message.unread;
    if (selected === "assigned") return message.assignedToMe;
    return true;
  });

  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-8 sm:py-10">
      <header className="workspace-list-header mb-4">
        <WorkspaceTitle view="inbox" title="Inbox" />
        <SectionTabs
          label="Inbox filters"
          items={[
            { label: "All", href: "?", current: selected === "all" },
            {
              label: `Unread (${unread})`,
              href: "?filter=unread",
              current: selected === "unread",
            },
            {
              label: "Assigned to me",
              href: "?filter=assigned",
              current: selected === "assigned",
            },
          ]}
        />
      </header>

      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-sheet">
        {visibleMessages.map((message) => (
          <li
            key={message.id}
            className="flex items-start gap-3 px-4 py-4 sm:gap-4 sm:px-5"
          >
            <span
              aria-hidden="true"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-wash text-xs font-semibold text-accent-ink"
            >
              {message.sender.charAt(0)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <p className="text-sm font-semibold text-ink">
                  {message.subject}
                </p>
                <span className="text-xs text-stone">{message.time}</span>
              </div>
              <p className="mt-1 text-sm text-graphite">{message.preview}</p>
              <p className="mt-2 flex items-center gap-2 text-xs text-stone">
                {message.sender}
                {message.unread && (
                  <span className="rounded-full bg-accent-wash px-2 py-0.5 text-accent-ink">
                    Unread
                  </span>
                )}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
