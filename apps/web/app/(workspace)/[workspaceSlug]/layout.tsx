"use client";

import { use } from "react";
import { usePathname } from "next/navigation";
import { WORKSPACE_FEATURES } from "../../../config/navigation";
import { AppShell } from "../../../components/layout";
import { SocketProvider } from "../../../providers/SocketProvider";

interface WorkspaceLayoutProps {
  children: React.ReactNode;
  params: Promise<{
    workspaceSlug: string;
  }>;
}

export default function WorkspaceLayout({
  children,
  params,
}: WorkspaceLayoutProps) {
  const pathname = usePathname();
  const { workspaceSlug } = use(params);

  const section = pathname.split("/")[2];
  const activeSection = WORKSPACE_FEATURES.find(({ href }) => href === section)?.href ?? "dashboard";

  return (
    <SocketProvider>
      <AppShell
        workspaceSlug={workspaceSlug}
        activeSection={activeSection}
        workspaceName="Nexus"
      >
        {children}
      </AppShell>
    </SocketProvider>
  );
}
