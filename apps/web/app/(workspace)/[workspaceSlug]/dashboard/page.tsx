"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { OrbitArt } from "../../../../components/experience/OrbitArt";
import { useAuth } from "../../../../hooks/use-auth";
import { AlertCircle, Calendar, Users } from "lucide-react";

export default function DashboardPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const firstName = user?.name ? user.name.split(" ")[0] : "";

  useEffect(() => {
    if (!isLoading && user && !user.onboarded) {
      router.push("/onboarding");
    }
  }, [user, isLoading, router]);

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center text-graphite bg-paper font-sans">
        <p className="animate-pulse">Verifying secure session...</p>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-8 max-w-7xl min-h-full text-ink font-sans">
      <header className="workspace-overview-banner mb-8">
        <div>
          <h1>Good morning, {firstName || "User"}</h1>
          <p>See what’s moving across your workspace.</p>
        </div>
        <OrbitArt />
      </header>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div className="bg-sheet rounded-xl p-4 border border-line hover:border-line-strong transition-all duration-200">
          <div className="flex items-center justify-between mb-2">
            <p className="text-graphite text-sm font-medium">Assigned Tasks</p>
            <AlertCircle className="w-4 h-4 text-accent-ink" />
          </div>
          <p className="text-2xl font-bold text-ink">12</p>
          <p className="text-xs text-stone mt-2">+2 from last week</p>
        </div>

        <div className="bg-sheet rounded-xl p-4 border border-line hover:border-line-strong transition-all duration-200">
          <div className="flex items-center justify-between mb-2">
            <p className="text-graphite text-sm font-medium">Team Members</p>
            <Users className="w-4 h-4 text-accent-ink" />
          </div>
          <p className="text-2xl font-bold text-ink">8</p>
          <p className="text-xs text-stone mt-2">Across 2 teams</p>
        </div>

        <div className="bg-sheet rounded-xl p-4 border border-line hover:border-line-strong transition-all duration-200">
          <div className="flex items-center justify-between mb-2">
            <p className="text-graphite text-sm font-medium">Meetings Today</p>
            <Calendar className="w-4 h-4 text-caution" />
          </div>
          <p className="text-2xl font-bold text-ink">3</p>
          <p className="text-xs text-stone mt-2">Next in 2 hours</p>
        </div>
      </div>

      <div className="bg-sheet rounded-xl border border-line p-6">
        <h2 className="text-lg font-semibold text-ink mb-4">
          Recent Activity
        </h2>
        <div className="space-y-4">
          {[
            {
              user: "Sarah Chen",
              action: "commented on",
              item: "Design System v2.0",
              time: "10 minutes ago",
            },
            {
              user: "John Park",
              action: "completed",
              item: "Set up React Native boilerplate",
              time: "1 hour ago",
            },
            {
              user: "Harshit Mehta",
              action: "assigned you to",
              item: "Implement authentication flow",
              time: "3 hours ago",
            },
          ].map((activity, index) => (
            <div
              key={index}
              className="flex items-start gap-3 pb-4 border-b border-line last:border-0"
            >
              <div className="w-8 h-8 bg-accent rounded-full flex-shrink-0"></div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-graphite">
                  <span className="font-semibold text-ink">
                    {activity.user}
                  </span>
                  {" " + activity.action + " "}
                  <span className="text-accent-ink font-medium">
                    {activity.item}
                  </span>
                </p>
                <p className="text-xs text-stone mt-1">{activity.time}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
