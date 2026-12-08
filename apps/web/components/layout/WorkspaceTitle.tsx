import type { ReactNode } from "react";
import { WORKSPACE_FEATURES } from "../../config/navigation";

export function WorkspaceTitle({
  view,
  title,
  children,
}: {
  view: string;
  title: string;
  children?: ReactNode;
}) {
  const Icon = WORKSPACE_FEATURES.find(({ href }) => href === view)?.icon;

  return (
    <div className="workspace-title">
      {Icon && (
        <span className="workspace-title-icon">
          <Icon size={24} strokeWidth={1.6} aria-hidden="true" />
        </span>
      )}
      <div>
        <h1>{title}</h1>
        {children && <p>{children}</p>}
      </div>
    </div>
  );
}
