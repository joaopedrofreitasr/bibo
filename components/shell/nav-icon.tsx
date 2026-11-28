import {
  BookOpen,
  CalendarDays,
  Headphones,
  HeartHandshake,
  House,
  Lightbulb,
  MessagesSquare,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";

import type { NavIcon as NavIconName } from "@/lib/navigation";

const ICONS: Record<NavIconName, LucideIcon> = {
  home: House,
  channels: MessagesSquare,
  learn: BookOpen,
  voice: Headphones,
  ideas: Lightbulb,
  calendar: CalendarDays,
  staff: Users,
  guardian: HeartHandshake,
  admin: ShieldCheck,
};

export function NavIcon({ name, className }: { name: NavIconName; className?: string }) {
  const Icon = ICONS[name];
  return <Icon className={className} aria-hidden />;
}
