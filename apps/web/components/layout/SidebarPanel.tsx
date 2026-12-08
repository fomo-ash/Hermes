"use client";

import { FeatureDial } from "./FeatureDial";
import styles from "./workspace.module.css";

interface SidebarPanelProps {
  workspaceSlug: string;
  activeSection: string;
  open: boolean;
  onClose: () => void;
}

export function SidebarPanel({
  workspaceSlug,
  activeSection,
  open,
  onClose,
}: SidebarPanelProps) {
  return (
    <aside
      id="workspace-navigation"
      className={styles.sidebar}
      data-open={open}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <FeatureDial
        workspaceSlug={workspaceSlug}
        activeSection={activeSection}
      />
    </aside>
  );
}
