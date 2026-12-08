import { MessageCircle } from "lucide-react";
import type { ReactNode } from "react";
import { SectionTabs } from "../layout/SectionTabs";

export function ChatNavigation({
  workspaceSlug,
  groups = false,
  action,
}: {
  workspaceSlug: string;
  groups?: boolean;
  action?: ReactNode;
}) {
  const base = `/${workspaceSlug}/chat`;

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line bg-sheet px-3 py-2 sm:px-5">
      <div className="flex items-center gap-2">
        <span className="chat-view-icon" aria-hidden="true">
          <MessageCircle size={18} />
        </span>
        <SectionTabs
          label="Conversations"
          items={[
            { label: "Direct messages", href: base, current: !groups },
            { label: "Groups", href: `${base}/groups`, current: groups },
          ]}
        />
      </div>
      {action}
    </div>
  );
}
