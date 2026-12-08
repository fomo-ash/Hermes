"use client";

import { useRef, useState, type ReactNode } from "react";
import { Aperture } from "lucide-react";
import { SidebarPanel } from "./SidebarPanel";
import { WorkspaceHeader } from "./WorkspaceHeader";
import styles from "./workspace.module.css";

interface AppShellProps {
  children: ReactNode;
  workspaceSlug: string;
  activeSection: string;
  workspaceName?: string;
}

export function AppShell({
  children,
  workspaceSlug,
  activeSection,
  workspaceName,
}: AppShellProps) {
  const [navigationOpen, setNavigationOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  function closeNavigation() {
    if (!navigationOpen) return;
    setNavigationOpen(false);
    if (toggleRef.current?.getClientRects().length) toggleRef.current.focus();
  }

  return (
    <div className={styles.shell}>
      <div className={styles.toolbar}>
        <button
          ref={toggleRef}
          type="button"
          className={styles.toggle}
          aria-label={
            navigationOpen
              ? "Close workspace navigation"
              : "Open workspace navigation"
          }
          aria-controls="workspace-navigation"
          aria-expanded={navigationOpen}
          onClick={() => {
            if (navigationOpen) {
              closeNavigation();
              return;
            }
            setNavigationOpen(true);
            requestAnimationFrame(() => {
              document
                .querySelector<HTMLElement>(
                  '#workspace-navigation [aria-current="location"]',
                )
                ?.focus({ preventScroll: true });
            });
          }}
        >
          <Aperture size={20} aria-hidden="true" />
        </button>
        <WorkspaceHeader
          workspaceSlug={workspaceSlug}
          workspaceName={workspaceName}
          activeSection={activeSection}
        />
      </div>
      <div className={styles.body}>
        <SidebarPanel
          workspaceSlug={workspaceSlug}
          activeSection={activeSection}
          open={navigationOpen}
          onClose={closeNavigation}
        />
        {navigationOpen && (
          <div
            className={styles.backdrop}
            aria-hidden="true"
            onClick={closeNavigation}
          />
        )}
        <main
          className={styles.content}
          data-view={activeSection}
          onFocusCapture={() => {
            if (navigationOpen && toggleRef.current?.getClientRects().length)
              setNavigationOpen(false);
          }}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
