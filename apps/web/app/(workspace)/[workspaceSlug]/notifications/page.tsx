import { WorkspaceTitle } from "../../../../components/layout/WorkspaceTitle";
import { SectionTabs } from "../../../../components/layout/SectionTabs";

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string | string[] }>;
}) {
  const notifications = [
    {
      id: 1,
      user: "Harshit Mehta",
      action: "assigned you a task",
      item: "NEX-102: Implement authentication flow",
      time: "18 minutes ago",
      read: false,
      type: "assignment",
    },
    {
      id: 2,
      user: "Alex Rivera",
      action: "commented on",
      item: "NEX-104: LGTM, just one nil on the border token naming.",
      time: "about 10 hours ago",
      read: false,
      type: "comment",
    },
    {
      id: 3,
      user: "Ashutosh Verma",
      action: "mentioned you in",
      item: "#engineering: token refresh review",
      time: "about 5 hours ago",
      read: false,
      type: "mention",
    },
    {
      id: 4,
      user: "Emma Wilson",
      action: "updated",
      item: "Q3 Growth Campaign progress to 15%",
      time: "about 14 hours ago",
      read: true,
      type: "update",
    },
    {
      id: 5,
      user: "Sarah Chen",
      action: "invited you to",
      item: "Design space: priya@nexus.so joined",
      time: "1 day ago",
      read: true,
      type: "invitation",
    },
  ];

  const { filter } = await searchParams;
  const selected =
    filter === "unread" || filter === "mentions" ? filter : "all";
  const unread = notifications.filter((item) => !item.read).length;
  const visibleNotifications = notifications.filter((item) => {
    if (selected === "unread") return !item.read;
    if (selected === "mentions") return item.type === "mention";
    return true;
  });

  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-8 sm:py-10">
      <header className="workspace-list-header mb-4">
        <WorkspaceTitle view="notifications" title="Notifications" />
        <SectionTabs
          label="Notification filters"
          items={[
            { label: "All", href: "?", current: selected === "all" },
            {
              label: `Unread (${unread})`,
              href: "?filter=unread",
              current: selected === "unread",
            },
            {
              label: "Mentions",
              href: "?filter=mentions",
              current: selected === "mentions",
            },
          ]}
        />
      </header>

      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-sheet">
        {visibleNotifications.map((item) => (
          <li
            key={item.id}
            className="flex items-start gap-3 px-4 py-4 sm:gap-4 sm:px-5"
          >
            <span
              aria-hidden="true"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-wash text-xs font-semibold text-accent-ink"
            >
              {item.user.charAt(0)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-graphite">
                <span className="font-semibold text-ink">{item.user}</span>{" "}
                {item.action}{" "}
                <span className="font-medium text-ink">{item.item}</span>
              </p>
              <p className="mt-2 flex items-center gap-2 text-xs text-stone">
                {item.time}
                {!item.read && (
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
