import { WorkspaceTitle } from "../../../../components/layout/WorkspaceTitle";
import { Filter, Orbit, Pause, Plus, Workflow } from "lucide-react";

export default function ProjectsPage() {
  const projects = [
    {
      id: 1,
      name: "Website Redesign",
      description: "Rebuild the marketing site with the new brand and CMS.",
      status: "ACTIVE" as const,
      progress: 65,
      members: 3,
      tasks: 18,
    },
    {
      id: 2,
      name: "Mobile App MVP",
      description: "Ship the first iOS and Android release of the Nexus app.",
      status: "ACTIVE" as const,
      progress: 32,
      members: 4,
      tasks: 24,
    },
    {
      id: 3,
      name: "Q3 Growth Campaign",
      description:
        "Coordinate the cross-channel launch for the new pricing tier.",
      status: "PLANNING" as const,
      progress: 15,
      members: 5,
      tasks: 9,
    },
    {
      id: 4,
      name: "Auth & Permissions",
      description: "Role-based access control and SSO across the platform.",
      status: "PAUSED" as const,
      progress: 48,
      members: 2,
      tasks: 12,
    },
  ];

  const stages = {
    ACTIVE: {
      label: "In motion",
      icon: Orbit,
      tone: "bg-positive-wash text-positive",
    },
    PLANNING: {
      label: "Scoping",
      icon: Workflow,
      tone: "bg-accent-wash text-accent-ink",
    },
    PAUSED: {
      label: "On hold",
      icon: Pause,
      tone: "bg-caution-wash text-caution",
    },
  } as const;
  return (
    <div className="p-4 sm:p-4 sm:p-8 max-w-7xl">
      {/* Header */}
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <div>
          <WorkspaceTitle view="projects" title="Projects">
            Manage and track all your workspace projects
          </WorkspaceTitle>
        </div>
        <button className="flex items-center gap-2 bg-accent hover:bg-accent-ink text-white px-4 py-2 rounded-lg transition-all duration-200">
          <Plus className="w-5 h-5" />
          New Project
        </button>
      </div>

      {/* Filter Bar */}
      <div className="mb-6 flex items-center gap-3">
        <button className="flex items-center gap-2 px-4 py-2 bg-sheet hover:bg-wash text-graphite rounded-lg border border-line transition-all duration-200">
          <Filter className="w-4 h-4" />
          Filter
        </button>
      </div>

      {/* Projects Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {projects.map((project) => {
          const stage = stages[project.status];
          return (
            <div
              key={project.id}
              className="bg-sheet rounded-xl border border-line hover:border-line-strong transition-all duration-200 overflow-hidden"
            >
              <div className="p-6">
                {/* Project Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-ink mb-1">
                      {project.name}
                    </h3>
                    <p className="text-sm text-graphite">
                      {project.description}
                    </p>
                  </div>
                  <span
                    className={
                      "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold " +
                      stage.tone
                    }
                  >
                    <stage.icon
                      size={14}
                      strokeWidth={1.8}
                      aria-hidden="true"
                    />
                    {stage.label}
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="mb-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-graphite font-medium">
                      Progress
                    </span>
                    <span className="text-xs text-graphite font-bold">
                      {project.progress}%
                    </span>
                  </div>
                  <div className="w-full bg-wash rounded-full h-2">
                    <div
                      className="bg-accent h-2 rounded-full transition-all duration-300"
                      style={{ width: `${project.progress}%` }}
                    ></div>
                  </div>
                </div>

                {/* Project Stats */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <div className="flex -space-x-2">
                      {Array.from({ length: Math.min(project.members, 3) }).map(
                        (_, i) => (
                          <div
                            key={i}
                            className="w-6 h-6 rounded-full bg-accent border border-line flex items-center justify-center text-xs text-white font-bold"
                          >
                            {i + 1}
                          </div>
                        ),
                      )}
                    </div>
                    <span className="text-xs text-graphite">
                      {project.members} members
                    </span>
                  </div>
                  <span className="text-xs text-graphite">
                    {project.tasks} tasks
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
