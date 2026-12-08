import { WorkspaceTitle } from "../../../../components/layout/WorkspaceTitle";
import { Settings, Users, Lock, CreditCard, Bell } from "lucide-react";

export default function SettingsPage() {
  const settingsSections = [
    {
      title: "Workspace Settings",
      icon: Settings,
      items: [
        { label: "General", description: "Workspace name, URL, and branding" },
        { label: "Members", description: "Invite and manage team members" },
        { label: "Permissions", description: "Roles and access control" },
      ],
    },
    {
      title: "Integrations",
      icon: Users,
      items: [
        {
          label: "API Keys",
          description: "Manage API access and integrations",
        },
        { label: "OAuth", description: "Third-party authentication" },
        { label: "Webhooks", description: "Event notifications" },
      ],
    },
    {
      title: "Security",
      icon: Lock,
      items: [
        {
          label: "Security",
          description: "Password and two-factor authentication",
        },
        { label: "Sessions", description: "Active sessions and devices" },
        { label: "Audit Log", description: "View workspace activity" },
      ],
    },
    {
      title: "Billing",
      icon: CreditCard,
      items: [
        { label: "Billing", description: "Subscription and payment methods" },
        { label: "Invoices", description: "Download past invoices" },
        { label: "Usage", description: "Track usage and quotas" },
      ],
    },
    {
      title: "Notifications",
      icon: Bell,
      items: [
        { label: "Email", description: "Email notification preferences" },
        { label: "Slack", description: "Slack integration and alerts" },
        { label: "Frequency", description: "Digest and batching settings" },
      ],
    },
  ];

  return (
    <div className="p-4 sm:p-8 max-w-6xl">
      {/* Header */}
      <div className="mb-8">
        <WorkspaceTitle view="settings" title="Settings">
          Manage your workspace preferences and integrations
        </WorkspaceTitle>
      </div>

      {/* Settings Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {settingsSections.map((section, sectionIndex) => {
          const Icon = section.icon;
          return (
            <div
              key={sectionIndex}
              className="bg-sheet rounded-xl border border-line overflow-hidden hover:border-line-strong transition-all duration-200"
            >
              {/* Section Header */}
              <div className="flex items-center gap-3 px-6 py-4 bg-sheet border-b border-line">
                <Icon className="w-5 h-5 text-accent-ink" />
                <h2 className="text-lg font-semibold text-ink">
                  {section.title}
                </h2>
              </div>

              {/* Section Items */}
              <div className="divide-y divide-slate-700">
                {section.items.map((item, itemIndex) => (
                  <button
                    key={itemIndex}
                    className="w-full flex items-start justify-between px-6 py-4 hover:bg-wash transition-all duration-200 text-left group"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-ink group-hover:text-ink">
                        {item.label}
                      </p>
                      <p className="text-xs text-stone mt-1">
                        {item.description}
                      </p>
                    </div>
                    <div className="ml-4 text-graphite group-hover:text-graphite transition-all duration-200">
                      →
                    </div>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Danger Zone */}
      <div className="mt-8 bg-negative-wash border border-line-strong rounded-lg p-6">
        <h3 className="text-lg font-semibold text-negative mb-2">
          Danger Zone
        </h3>
        <p className="text-sm text-graphite mb-4">
          Irreversible actions that require caution
        </p>
        <button className="px-4 py-2 bg-negative-wash text-negative hover:bg-negative-wash border border-line-strong rounded-lg text-sm font-medium transition-all duration-200">
          Delete Workspace
        </button>
      </div>
    </div>
  );
}
