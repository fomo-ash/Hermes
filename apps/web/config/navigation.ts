import {
  LayoutGrid,
  Gamepad2,
  MessageCircle,
  FileText,
  Users,
  Lightbulb,
  Bell,
  Mail,
  Settings,
  LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export const WORKSPACE_FEATURES = [
  {
    label: "Overview",
    href: "dashboard",
    icon: LayoutGrid,
  },
  {
    label: "Chat",
    href: "chat",
    icon: MessageCircle,
  },
  {
    label: "Projects",
    href: "projects",
    icon: FileText,
  },
  {
    label: "Members",
    href: "members",
    icon: Users,
  },
  {
    label: "Knowledge",
    href: "knowledge",
    icon: Lightbulb,
  },
  {
    label: "Notifications",
    href: "notifications",
    icon: Bell,
  },
  {
    label: "Inbox",
    href: "inbox",
    icon: Mail,
  },
  {
    label: "Settings",
    href: "settings",
    icon: Settings,
  },
  { label: "Games", href: "games", icon: Gamepad2 },
] satisfies [NavItem, ...NavItem[]];
