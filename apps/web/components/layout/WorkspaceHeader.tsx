"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { WORKSPACE_FEATURES } from "../../config/navigation";
import { ChevronDown, Plus, Check, Loader2, Copy, LogOut } from "lucide-react";
import { UserMenu } from "./UserMenu";
import { useWorkspaces } from "../../hooks/use-workspaces";
import { api } from "../../lib/auth";

interface WorkspaceHeaderProps {
  workspaceSlug: string;
  workspaceName?: string;
  activeSection: string;
}

export function WorkspaceHeader({
  workspaceSlug,
  workspaceName = "Nexus",
  activeSection,
}: WorkspaceHeaderProps) {
  const router = useRouter();
  const { workspaces, refetch } = useWorkspaces();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [copied, setCopied] = useState(false);
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [inviteCode, setInviteCode] = useState("");
  const [isJoining, setIsJoining] = useState(false);
  const [joinErrorMsg, setJoinErrorMsg] = useState("");

  const currentView = WORKSPACE_FEATURES.find(({ href }) => href === activeSection);
  const activeWorkspace = workspaces.find((w) => w.slug === workspaceSlug);
  const currentWorkspaceName = activeWorkspace ? activeWorkspace.name : workspaceName;
  const workspaceInitials = currentWorkspaceName ? currentWorkspaceName.charAt(0).toUpperCase() : "N";

  const handleCopyInvite = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleLeaveWorkspace = async () => {
    if (!window.confirm(`Are you sure you want to leave ${currentWorkspaceName}?`)) return;
    try {
      setDropdownOpen(false);
      await api.delete(`/api/v1/workspaces/${workspaceSlug}/members/leave`);
      await refetch();
      router.push("/workspaces");
    } catch (err: any) {
      alert(err.response?.data?.error || err.message || "Failed to leave workspace. Owners cannot leave their own workspace.");
    }
  };

  return (
    <header className="h-14 min-w-0 flex-1 flex items-center justify-between gap-1 px-1 sm:px-3">
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        <Link href="/workspaces" className="hidden shrink-0 rounded-lg px-2 py-2 text-sm font-medium text-graphite hover:bg-wash sm:inline-flex">Workspaces</Link>
        <span aria-hidden="true" className="hidden text-stone sm:inline">/</span>
      <div className="relative min-w-0">
        <button
          onClick={() => setDropdownOpen(!dropdownOpen)}
          aria-expanded={dropdownOpen}
          className="flex max-w-full items-center gap-2 p-2 rounded-lg hover:bg-paper transition-colors duration-200"
        >
          <div className="w-6 h-6 shrink-0 bg-accent rounded flex items-center justify-center text-white text-xs font-bold">
            {workspaceInitials}
          </div>
          <span className="text-sm font-semibold text-ink truncate">
            {currentWorkspaceName}
          </span>
          <ChevronDown className="w-4 h-4 shrink-0 text-graphite" />
        </button>

        {dropdownOpen && (
          <>
            {/* Backdrop to close dropdown on click outside */}
            <div className="fixed inset-0 z-40" onClick={() => setDropdownOpen(false)} />
            
            <div className="absolute -left-11 sm:left-0 mt-2 w-64 bg-sheet border border-line rounded-lg shadow-xl overflow-hidden z-50 p-2 space-y-1">
              <Link href="/workspaces" className="block rounded-lg px-3 py-2 text-sm font-medium text-accent-ink hover:bg-accent-wash sm:hidden">All workspaces</Link>
              <div className="px-3 py-1.5 border-b border-line pb-2 mb-1">
                <div className="text-xs font-semibold text-graphite uppercase tracking-wider">
                  Active Workspace
                </div>
                <div className="text-sm font-bold text-ink mt-1 truncate">
                  {currentWorkspaceName}
                </div>
                {activeWorkspace?.inviteCode && (
                  <div className="flex items-center justify-between bg-sheet border border-line rounded px-2 py-1 mt-1.5 text-xs text-graphite">
                    <span className="font-mono">Code: {activeWorkspace.inviteCode}</span>
                    <button
                      onClick={() => handleCopyInvite(activeWorkspace.inviteCode)}
                      className="text-stone hover:text-graphite transition-colors"
                      title="Copy invite code"
                    >
                      {copied ? (
                        <Check className="w-3.5 h-3.5 text-positive" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                )}
              </div>

              <div className="px-3 py-1.5 text-xs font-semibold text-graphite uppercase tracking-wider">
                Workspaces
              </div>
              <div className="max-h-48 overflow-y-auto space-y-0.5">
                {workspaces.map((w) => {
                  const isActive = w.slug === workspaceSlug;
                  return (
                    <button
                      key={w.id}
                      onClick={() => {
                        setDropdownOpen(false);
                        router.push(`/${w.slug}/dashboard`);
                      }}
                      className={`flex items-center justify-between w-full px-3 py-2 text-sm rounded-lg transition-all duration-200 ${
                        isActive
                          ? "bg-accent-wash text-accent-ink border border-line-strong"
                          : "text-graphite hover:bg-wash hover:text-ink"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <div className="w-5 h-5 bg-wash rounded flex items-center justify-center text-xs font-bold text-graphite">
                          {w.name.charAt(0).toUpperCase()}
                        </div>
                        <span className="truncate">{w.name}</span>
                      </div>
                      {isActive && <Check className="w-4 h-4 text-accent-ink flex-shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <div className="border-t border-line mt-1 pt-1 space-y-1">
                <button
                  onClick={() => {
                    setDropdownOpen(false);
                    setModalOpen(true);
                  }}
                  className="flex items-center gap-2 px-3 py-2 w-full text-sm text-graphite hover:bg-wash rounded-lg transition-all duration-200"
                >
                  <Plus className="w-4 h-4 text-graphite" />
                  Create Workspace
                </button>
                <button
                  onClick={() => {
                    setDropdownOpen(false);
                    setJoinModalOpen(true);
                  }}
                  className="flex items-center gap-2 px-3 py-2 w-full text-sm text-graphite hover:bg-wash rounded-lg transition-all duration-200 font-semibold"
                >
                  <Plus className="w-4 h-4 text-graphite rotate-45" />
                  Join Workspace
                </button>
                <button
                  onClick={handleLeaveWorkspace}
                  className="flex items-center gap-2 px-3 py-2 w-full text-sm text-negative hover:bg-negative-wash hover:text-negative rounded-lg transition-all duration-200 font-semibold mt-1"
                >
                  <LogOut className="w-4 h-4" />
                  Leave Workspace
                </button>
              </div>
            </div>
          </>
        )}
      </div>

        {currentView && (
          <div className="flex min-w-0 items-center gap-2 text-sm text-graphite">
            <span aria-hidden="true">/</span>
            <span className="truncate font-medium" aria-current="location">{currentView.label}</span>
          </div>
        )}
      </div>
      <UserMenu workspaceSlug={workspaceSlug} />

      {/* Create Workspace Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-sheet border border-line rounded-xl p-6 w-full max-w-md space-y-4">
            <div>
              <h3 className="text-lg font-bold text-ink">Create New Workspace</h3>
              <p className="text-sm text-graphite mt-1">
                Create a workspace to collaborate with your team.
              </p>
            </div>

            {errorMsg && (
              <div className="p-3 bg-negative-wash border border-line-strong text-negative text-sm rounded-lg">
                {errorMsg}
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
                  setModalOpen(false);
                  setNewWorkspaceName("");
                  setErrorMsg("");
                }}
                disabled={isCreating}
                className="px-4 py-2 border border-line hover:bg-wash text-sm font-semibold rounded-lg text-graphite transition-all"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (newWorkspaceName.trim().length < 3) {
                    setErrorMsg("Workspace name must be at least 3 characters.");
                    return;
                  }
                  setIsCreating(true);
                  setErrorMsg("");
                  try {
                    const res = await api.post("/api/v1/workspaces", {
                      name: newWorkspaceName.trim(),
                    });
                    // On success, refetch workspaces list
                    await refetch();
                    setModalOpen(false);
                    setNewWorkspaceName("");
                    // Navigate to the newly created workspace
                    router.push(`/${res.data.slug}/dashboard`);
                  } catch (err: any) {
                    setErrorMsg(err.message || "Failed to create workspace.");
                  } finally {
                    setIsCreating(false);
                  }
                }}
                disabled={isCreating || newWorkspaceName.trim().length < 3}
                className="px-4 py-2 bg-accent hover:bg-accent-ink disabled:opacity-50 text-sm font-semibold rounded-lg text-white flex items-center gap-2 transition-all"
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
                Enter the 8-character invite code of the workspace you want to join.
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
                onChange={(e) => setInviteCode(e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase())}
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
                className="px-4 py-2 border border-line hover:bg-wash text-sm font-semibold rounded-lg text-graphite transition-all"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (inviteCode.trim().length !== 8) {
                    setJoinErrorMsg("Invite code must be exactly 8 characters.");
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
                className="px-4 py-2 bg-accent hover:bg-accent-ink disabled:opacity-50 text-sm font-semibold rounded-lg text-white flex items-center gap-2 transition-all"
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
    </header>
  );
}
