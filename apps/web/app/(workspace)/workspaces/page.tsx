"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ExperienceNav } from "../../../components/experience/ExperienceNav";
import { OrbitArt } from "../../../components/experience/OrbitArt";
import { GamesCard } from "../../../components/experience/GamesCard";
import { useWorkspaces } from "../../../hooks/use-workspaces";
import { useAuth } from "../../../hooks/use-auth";
import { api } from "../../../lib/auth";
import { Plus, ArrowRight, Loader2 } from "lucide-react";

export default function WorkspacesPage() {
  const router = useRouter();
  const { logout } = useAuth();
  const { workspaces, isLoading, error, refetch } = useWorkspaces();

  // Create workspace modal states
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [createErrorMsg, setCreateErrorMsg] = useState("");

  // Join workspace modal states
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [inviteCode, setInviteCode] = useState("");
  const [isJoining, setIsJoining] = useState(false);
  const [joinErrorMsg, setJoinErrorMsg] = useState("");

  return (
    <div className="experience-page">
      <ExperienceNav>
        <button type="button" onClick={logout}>
          Sign out
        </button>
      </ExperienceNav>
      <main className="experience-container">
        <section className="workspace-intro">
          <div>
            <h1>Your workspaces</h1>
            <p>
              Open a team space to pick up the conversation and get back to your
              projects.
            </p>
            <div className="experience-actions">
              <button
                type="button"
                className="experience-button"
                onClick={() => setCreateModalOpen(true)}
              >
                <Plus size={17} aria-hidden="true" /> Create workspace
              </button>
              <button
                type="button"
                className="experience-text-link"
                onClick={() => setJoinModalOpen(true)}
              >
                Join with a code
              </button>
            </div>
          </div>
          <OrbitArt />
        </section>

        <section aria-label="Available workspaces" className="mb-10">
          {isLoading ? (
            <p
              role="status"
              className="flex items-center gap-2 py-7 text-graphite"
            >
              <Loader2
                className="h-5 w-5 motion-safe:animate-spin"
                aria-hidden="true"
              />{" "}
              Loading workspaces…
            </p>
          ) : error ? (
            <div
              role="alert"
              className="rounded-xl border border-line p-5 text-negative"
            >
              <p>{error}</p>
              <button
                type="button"
                className="experience-text-link"
                onClick={refetch}
              >
                Try again
              </button>
            </div>
          ) : workspaces.length === 0 ? (
            <div className="rounded-xl border border-line bg-sheet p-6">
              <h2 className="font-semibold">No workspaces yet</h2>
              <p className="mt-1 text-graphite">
                Create a workspace for your team or join using an invite code.
              </p>
            </div>
          ) : (
            <ul className="workspace-list">
              {workspaces.map((workspace) => (
                <li key={workspace.id}>
                  <Link
                    href={`/${workspace.slug}/dashboard`}
                    className="workspace-row"
                  >
                    <span className="workspace-initial" aria-hidden="true">
                      {workspace.name.charAt(0).toUpperCase()}
                    </span>
                    <span className="workspace-name">
                      <strong>{workspace.name}</strong>
                      {(workspace.myRole || workspace.memberCount != null) && (
                        <small>
                          {workspace.myRole?.toLowerCase()}
                          {workspace.myRole &&
                            workspace.memberCount != null &&
                            " · "}
                          {workspace.memberCount != null && (
                            <>
                              {workspace.memberCount}{" "}
                              {workspace.memberCount === 1
                                ? "member"
                                : "members"}
                            </>
                          )}
                        </small>
                      )}
                    </span>
                    <ArrowRight size={20} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <GamesCard />
      </main>

      {/* Create Workspace Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-sheet border border-line rounded-xl p-6 w-full max-w-md space-y-4">
            <div>
              <h3 className="text-lg font-bold text-ink">
                Create New Workspace
              </h3>
              <p className="text-sm text-graphite mt-1">
                Create a workspace to collaborate with your team.
              </p>
            </div>

            {createErrorMsg && (
              <div className="p-3 bg-negative-wash border border-line-strong text-negative text-sm rounded-lg">
                {createErrorMsg}
              </div>
            )}

            <div className="space-y-2">
              <label className="text-xs font-semibold text-graphite uppercase tracking-wider block">
                Workspace Name
              </label>
              <input
                type="text"
                value={newWorkspaceName}
                onChange={(e) => setNewWorkspaceName(e.target.value)}
                placeholder="e.g. Acme Corporation"
                className="w-full h-10 px-3 bg-paper border border-line rounded-lg text-ink text-sm focus:outline-none focus:border-accent transition-colors"
                autoFocus
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setCreateModalOpen(false);
                  setNewWorkspaceName("");
                  setCreateErrorMsg("");
                }}
                disabled={isCreating}
                className="px-4 py-2 border border-line hover:bg-wash text-sm font-semibold rounded-lg text-graphite transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (newWorkspaceName.trim().length < 3) {
                    setCreateErrorMsg(
                      "Workspace name must be at least 3 characters.",
                    );
                    return;
                  }
                  setIsCreating(true);
                  setCreateErrorMsg("");
                  try {
                    const res = await api.post("/api/v1/workspaces", {
                      name: newWorkspaceName.trim(),
                    });
                    await refetch();
                    setCreateModalOpen(false);
                    setNewWorkspaceName("");
                    router.push(`/${res.data.slug}/dashboard`);
                  } catch (err: any) {
                    setCreateErrorMsg(
                      err.message || "Failed to create workspace.",
                    );
                  } finally {
                    setIsCreating(false);
                  }
                }}
                disabled={isCreating || newWorkspaceName.trim().length < 3}
                className="px-4 py-2 bg-accent hover:bg-accent-ink disabled:opacity-50 text-sm font-semibold rounded-lg text-white flex items-center gap-2 transition-all cursor-pointer"
              >
                {isCreating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  "Create Workspace"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Join Workspace Modal */}
      {joinModalOpen && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-sheet border border-line rounded-xl p-6 w-full max-w-md space-y-4">
            <div>
              <h3 className="text-lg font-bold text-ink">Join Workspace</h3>
              <p className="text-sm text-graphite mt-1">
                Enter the 8-character invite code of the workspace you want to
                join.
              </p>
            </div>

            {joinErrorMsg && (
              <div className="p-3 bg-negative-wash border border-line-strong text-negative text-sm rounded-lg">
                {joinErrorMsg}
              </div>
            )}

            <div className="space-y-2">
              <label className="text-xs font-semibold text-graphite uppercase tracking-wider block">
                Invite Code
              </label>
              <input
                type="text"
                value={inviteCode}
                onChange={(e) =>
                  setInviteCode(
                    e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase(),
                  )
                }
                placeholder="e.g. A1B2C3D4"
                maxLength={8}
                className="w-full h-10 px-3 bg-paper border border-line rounded-lg text-white font-mono text-sm tracking-widest focus:outline-none focus:border-accent transition-colors"
                autoFocus
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setJoinModalOpen(false);
                  setInviteCode("");
                  setJoinErrorMsg("");
                }}
                disabled={isJoining}
                className="px-4 py-2 border border-line hover:bg-wash text-sm font-semibold rounded-lg text-graphite transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (inviteCode.trim().length !== 8) {
                    setJoinErrorMsg(
                      "Invite code must be exactly 8 characters.",
                    );
                    return;
                  }
                  setIsJoining(true);
                  setJoinErrorMsg("");
                  try {
                    const res = await api.post("/api/v1/workspaces/join", {
                      inviteCode: inviteCode.trim().toUpperCase(),
                    });
                    await refetch();
                    setJoinModalOpen(false);
                    setInviteCode("");
                    router.push(`/${res.data.slug}/dashboard`);
                  } catch (err: any) {
                    setJoinErrorMsg(err.message || "Failed to join workspace.");
                  } finally {
                    setIsJoining(false);
                  }
                }}
                disabled={isJoining || inviteCode.trim().length !== 8}
                className="px-4 py-2 bg-accent hover:bg-accent-ink disabled:opacity-50 text-sm font-semibold rounded-lg text-white flex items-center gap-2 transition-all cursor-pointer"
              >
                {isJoining ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    Joining...
                  </>
                ) : (
                  "Join Workspace"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
