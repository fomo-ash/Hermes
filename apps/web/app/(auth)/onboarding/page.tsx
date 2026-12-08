"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
// import { api } from "../lib/auth";
import { api } from "../../../lib/auth";
import {
  AtSign,
  Image as ImageIcon,
  ArrowRight,
  Loader2,
  CheckCircle2,
  XCircle,
  Building2,
} from "lucide-react";

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [username, setUsername] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [workspaceMode, setWorkspaceMode] = useState<"create" | "join">("create");
  const [inviteCode, setInviteCode] = useState("");
  const [isChecking, setIsChecking] = useState(false);
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);

  const debounceTimeout = useRef<NodeJS.Timeout | null>(null);

  // 1. Fetch user on mount to check auth status and pre-fill Google values
  useEffect(() => {
    api
      .get("/api/v1/auth/me")
      .then((res) => {
        const user = res.data.user;
        if (user.onboarded) {
          // If already onboarded, redirect straight to dashboard
          router.push("/dashboard");
        } else {
          // Pre-fill image URL from Google if present
          if (user.imageUrl) {
            setImageUrl(user.imageUrl);
          }
          setPageLoading(false);
        }
      })
      .catch(() => {
        // If not logged in at all, redirect to login
        router.push("/login");
      });
  }, [router]);

  // 2. Real-time Username Availability Check
  const checkUsername = (name: string) => {
    if (debounceTimeout.current) clearTimeout(debounceTimeout.current);

    const cleanName = name.trim().toLowerCase();
    if (cleanName.length < 3) {
      setIsAvailable(null);
      setIsChecking(false);
      return;
    }

    setIsChecking(true);
    setErrorMessage("");

    debounceTimeout.current = setTimeout(() => {
      api
        .get("/api/v1/onboarding/check-username", {
          params: { username: cleanName },
        })
        .then((res) => {
          setIsAvailable(res.data.available);
          setIsChecking(false);
        })
        .catch((err) => {
          setErrorMessage(
            err.message || "Failed to check username availability.",
          );
          setIsChecking(false);
        });
    }, 400); // 400ms debounce
  };

  const handleUsernameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/[^a-zA-Z0-9_-]/g, ""); // Allow only clean characters
    setUsername(value);
    checkUsername(value);
  };

  // 3. Handle step transitions
  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    if (isAvailable && username.trim().length >= 3) {
      setStep(2);
    }
  };

  const handleAvatarNext = (e: React.FormEvent) => {
    e.preventDefault();
    setStep(3);
  };

  const handleAvatarSkip = () => {
    setImageUrl("");
    setStep(3);
  };

  // 4. Final submission — creates/joins user profile AND workspace together
  const handleCompleteSetup = async (e: React.FormEvent) => {
    e.preventDefault();

    if (workspaceMode === "create" && workspaceName.trim().length < 3) {
      setErrorMessage("Workspace name must be at least 3 characters.");
      return;
    }

    if (workspaceMode === "join" && inviteCode.trim().length !== 8) {
      setErrorMessage("Invite code must be exactly 8 characters.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const payload: any = {
        username: username.trim().toLowerCase(),
        imageUrl: imageUrl.trim() || undefined,
      };

      if (workspaceMode === "create") {
        payload.workspaceName = workspaceName.trim();
      } else {
        payload.inviteCode = inviteCode.trim().toUpperCase();
      }

      const res = await api.post("/api/v1/onboarding", payload);
      const redirectUrl = res.data.workspace
        ? `/${res.data.workspace.slug}/dashboard`
        : "/dashboard";
      router.push(redirectUrl);
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to complete onboarding.");
      setIsSubmitting(false);
    }
  };

  if (pageLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-paper text-graphite">
        <Loader2 className="w-8 h-8 animate-spin text-accent-ink mr-2" />
        <span>Loading secure onboarding session...</span>
      </div>
    );
  }

  const stepTitles: Record<1 | 2 | 3, string> = {
    1: "Choose a username",
    2: "Setup your profile picture",
    3: workspaceMode === "create" ? "Create your workspace" : "Join a workspace",
  };

  const stepSubtitles: Record<1 | 2 | 3, string> = {
    1: "Choose a unique username so your team can refer to you.",
    2: "Add an image URL so your team can recognize you.",
    3:
      workspaceMode === "create"
        ? "Give your workspace a name. You can create more later."
        : "Enter the 8-character invite code to join your team.",
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-paper">
      {/* Header section */}
      <div className="flex flex-col items-center mb-8">
        <div className="w-12 h-12 rounded-xl bg-accent flex items-center justify-center text-white font-extrabold text-2xl mb-4 select-none">
          H
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-ink mb-2 text-center">
          {stepTitles[step]}
        </h1>
        <p className="text-sm text-graphite text-center max-w-xs leading-relaxed">
          {stepSubtitles[step]}
        </p>

        {/* Step progress dots */}
        <div className="flex items-center gap-2 mt-5">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                s === step ? "w-6 bg-accent" : "w-1.5 bg-wash"
              }`}
            />
          ))}
        </div>
      </div>

      <div className="bg-sheet border border-line rounded-xl p-8 w-full max-w-md">
        {errorMessage && (
          <div className="mb-4 p-3 bg-negative-wash border border-line-strong text-negative text-sm rounded-lg flex items-center gap-2">
            <XCircle className="w-4 h-4 text-negative shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {step === 1 && (
          /* ================= STEP 1: USERNAME ================= */
          <form onSubmit={handleNextStep} className="space-y-6">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-graphite uppercase tracking-wider block">
                Username
              </label>
              <div className="relative flex items-center">
                <AtSign className="w-5 h-5 text-stone absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  value={username}
                  onChange={handleUsernameChange}
                  placeholder="e.g. alex_rivera"
                  className="w-full h-12 pl-10 pr-10 bg-paper border border-line rounded-lg text-ink text-sm focus:outline-none focus:border-accent transition-colors"
                  autoFocus
                  required
                />

                {/* Inline loading and availability check indicators */}
                <div className="absolute right-3">
                  {isChecking && (
                    <Loader2 className="w-5 h-5 text-accent-ink animate-spin" />
                  )}
                  {!isChecking && isAvailable === true && (
                    <CheckCircle2 className="w-5 h-5 text-positive" />
                  )}
                  {!isChecking && isAvailable === false && (
                    <XCircle className="w-5 h-5 text-negative" />
                  )}
                </div>
              </div>

              {/* Status helper text */}
              {!isChecking && isAvailable === true && (
                <p className="text-xs text-positive">Username is available.</p>
              )}
              {!isChecking && isAvailable === false && (
                <p className="text-xs text-negative">
                  Username is already taken.
                </p>
              )}
              {username.length > 0 && username.length < 3 && (
                <p className="text-xs text-stone">
                  Username must be at least 3 characters.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={!isAvailable || isChecking || username.length < 3}
              className="inline-flex items-center justify-center w-full h-12 px-5 bg-white text-ink border border-line-strong rounded-lg cursor-pointer font-semibold text-sm transition-all duration-200 shadow-sm hover:bg-paper hover:border-accent hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
            >
              Continue
              <ArrowRight className="w-4 h-4 ml-2" />
            </button>
          </form>
        )}

        {step === 2 && (
          /* ================= STEP 2: AVATAR ================= */
          <form onSubmit={handleAvatarNext} className="space-y-6">
            <div className="flex flex-col items-center mb-6">
              <div className="w-24 h-24 rounded-full bg-paper border-2 border-line overflow-hidden flex items-center justify-center shadow-inner relative group">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt="Avatar preview"
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src =
                        "https://i.pravatar.cc/150?img=12";
                    }}
                  />
                ) : (
                  <ImageIcon className="w-8 h-8 text-stone" />
                )}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-graphite uppercase tracking-wider block">
                Avatar Image URL
              </label>
              <div className="relative flex items-center">
                <ImageIcon className="w-5 h-5 text-stone absolute left-3 pointer-events-none" />
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://example.com/avatar.jpg"
                  className="w-full h-12 pl-10 pr-4 bg-paper border border-line rounded-lg text-ink text-sm focus:outline-none focus:border-accent transition-colors"
                />
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <button
                type="submit"
                className="inline-flex items-center justify-center w-full h-12 px-5 bg-white text-ink border border-line-strong rounded-lg cursor-pointer font-semibold text-sm transition-all duration-200 shadow-sm hover:bg-paper hover:border-accent hover:-translate-y-0.5 active:translate-y-0"
              >
                Continue
                <ArrowRight className="w-4 h-4 ml-2" />
              </button>
              <button
                type="button"
                onClick={handleAvatarSkip}
                className="inline-flex items-center justify-center w-full h-12 px-5 bg-transparent text-graphite hover:text-ink hover:bg-wash border border-transparent rounded-lg cursor-pointer font-semibold text-sm transition-all"
              >
                Skip for now
              </button>
            </div>
          </form>
        )}

        {step === 3 && (
          /* ================= STEP 3: WORKSPACE ================= */
          <form onSubmit={handleCompleteSetup} className="space-y-6">
            {/* Mode Selector Tabs */}
            <div className="flex bg-paper p-1 rounded-lg border border-line mb-4">
              <button
                type="button"
                onClick={() => {
                  setWorkspaceMode("create");
                  setErrorMessage("");
                }}
                className={`flex-1 py-2 text-xs font-semibold rounded-md transition-all ${
                  workspaceMode === "create"
                    ? "bg-accent-wash text-accent-ink shadow-sm"
                    : "text-graphite hover:text-ink"
                }`}
              >
                Create Workspace
              </button>
              <button
                type="button"
                onClick={() => {
                  setWorkspaceMode("join");
                  setErrorMessage("");
                }}
                className={`flex-1 py-2 text-xs font-semibold rounded-md transition-all ${
                  workspaceMode === "join"
                    ? "bg-accent-wash text-accent-ink shadow-sm"
                    : "text-graphite hover:text-ink"
                }`}
              >
                Join Workspace
              </button>
            </div>

            {workspaceMode === "create" ? (
              <div className="space-y-2">
                <label className="text-xs font-semibold text-graphite uppercase tracking-wider block">
                  Workspace Name
                </label>
                <div className="relative flex items-center">
                  <Building2 className="w-5 h-5 text-stone absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    value={workspaceName}
                    onChange={(e) => setWorkspaceName(e.target.value)}
                    placeholder="Acme Inc."
                    className="w-full h-12 pl-10 pr-4 bg-paper border border-line rounded-lg text-ink text-sm focus:outline-none focus:border-accent transition-colors"
                    autoFocus
                    required
                  />
                </div>
                <p className="text-xs text-stone">
                  You can create additional workspaces later.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <label className="text-xs font-semibold text-graphite uppercase tracking-wider block">
                  Workspace Invite Code
                </label>
                <div className="relative flex items-center">
                  <AtSign className="w-5 h-5 text-stone absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase())}
                    placeholder="e.g. A1B2C3D4"
                    maxLength={8}
                    className="w-full h-12 pl-10 pr-4 bg-paper border border-line rounded-lg text-white font-mono text-sm tracking-widest focus:outline-none focus:border-accent transition-colors"
                    autoFocus
                    required
                  />
                </div>
                <p className="text-xs text-stone">
                  Ask your workspace administrator for the 8-character invite code.
                </p>
              </div>
            )}

            <div className="flex flex-col gap-3">
              <button
                type="submit"
                disabled={
                  isSubmitting ||
                  (workspaceMode === "create" && workspaceName.trim().length < 3) ||
                  (workspaceMode === "join" && inviteCode.trim().length !== 8)
                }
                className="inline-flex items-center justify-center w-full h-12 px-5 bg-white text-ink border border-line-strong rounded-lg cursor-pointer font-semibold text-sm transition-all duration-200 shadow-sm hover:bg-paper hover:border-accent hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    {workspaceMode === "create" ? "Creating Workspace..." : "Joining Workspace..."}
                  </>
                ) : (
                  workspaceMode === "create" ? "Create Workspace" : "Join Workspace"
                )}
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                disabled={isSubmitting}
                className="inline-flex items-center justify-center w-full h-12 px-5 bg-transparent text-graphite hover:text-ink hover:bg-wash border border-transparent rounded-lg cursor-pointer font-semibold text-sm transition-all disabled:opacity-50"
              >
                Back
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
