"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, LogOut, Settings, User } from "lucide-react";
import { useAuth } from "../../hooks/use-auth";

interface UserMenuProps {
  workspaceSlug: string;
}

export function UserMenu({ workspaceSlug }: UserMenuProps) {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();

  const userInitials = user?.name
    ? user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "U";

  return (
    <div className="relative">
      <button
        aria-label="Account menu" aria-expanded={open} onClick={() => setOpen(!open)}
        className="flex max-w-48 items-center gap-2 px-2 py-2 rounded-lg text-graphite hover:bg-paper transition-colors duration-200"
      >
        <div className="w-6 h-6 shrink-0 bg-graphite rounded flex items-center justify-center text-white text-xs font-bold overflow-hidden">
          {user?.imageUrl ? (
            <img
              src={user.imageUrl}
              alt={user.name}
              className="w-full h-full object-cover"
            />
          ) : (
            userInitials
          )}
        </div>
        <span className="text-sm hidden sm:block truncate">
          {user?.name || "Loading..."}
        </span>
        <ChevronDown className="w-4 h-4 text-graphite" />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-48 bg-sheet border border-line rounded-lg shadow-xl overflow-hidden z-50">
          <div className="p-4 border-b border-line">
            <p className="text-sm font-semibold text-ink">
              {user?.name || "User"}
            </p>
            <p className="text-xs text-graphite truncate">
              {user?.email || ""}
            </p>
          </div>

          <nav className="p-2 space-y-1">
            <Link
              href={`/${workspaceSlug}/settings/profile`}
              className="flex items-center gap-3 px-3 py-2 text-sm text-graphite hover:bg-wash rounded-lg transition-all duration-200"
            >
              <User className="w-4 h-4" />
              Profile
            </Link>
            <Link
              href={`/${workspaceSlug}/settings`}
              className="flex items-center gap-3 px-3 py-2 text-sm text-graphite hover:bg-wash rounded-lg transition-all duration-200"
            >
              <Settings className="w-4 h-4" />
              Settings
            </Link>
          </nav>

          <div className="p-2 border-t border-line">
            <button
              onClick={logout}
              className="flex items-center gap-3 px-3 py-2 w-full text-sm text-negative hover:bg-negative-wash rounded-lg transition-all duration-200"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
