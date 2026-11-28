import { MANAGER_ROLES, ROLES, STAFF_ROLES, type Role } from "@/lib/auth/roles";
import { t } from "@/lib/i18n";

export type NavIcon = "home" | "channels" | "learn" | "voice" | "ideas" | "calendar" | "staff" | "guardian" | "admin";

export type NavItem = {
  href: string;
  label: string;
  icon: NavIcon;
  /** false = módulo ainda não construído (aparece desabilitado com "Em breve"). */
  available: boolean;
  /** Aparece na barra inferior do celular (máx. 5). */
  mobile?: boolean;
};

type NavDefinition = NavItem & { roles: readonly Role[] };

const STUDENT_AND_STAFF = ["student", ...STAFF_ROLES] as const;

const NAV: NavDefinition[] = [
  { href: "/", label: t.nav.home, icon: "home", available: true, mobile: true, roles: ROLES },
  { href: "/channels", label: t.nav.channels, icon: "channels", available: false, mobile: true, roles: STUDENT_AND_STAFF },
  { href: "/learn", label: t.nav.learn, icon: "learn", available: false, mobile: true, roles: STUDENT_AND_STAFF },
  { href: "/voice", label: t.nav.voice, icon: "voice", available: false, mobile: true, roles: STUDENT_AND_STAFF },
  { href: "/ideas", label: t.nav.ideas, icon: "ideas", available: false, roles: STUDENT_AND_STAFF },
  { href: "/classes", label: t.nav.calendar, icon: "calendar", available: false, mobile: true, roles: ROLES },
  { href: "/channels/equipe", label: t.nav.staffRoom, icon: "staff", available: false, roles: STAFF_ROLES },
  { href: "/consentimento", label: t.nav.guardian, icon: "guardian", available: true, mobile: true, roles: ["guardian"] },
  { href: "/admin/convites", label: t.nav.admin, icon: "admin", available: true, roles: MANAGER_ROLES },
];

/** Itens de navegação visíveis para um papel (a permissão real é do RLS). */
export function navigationFor(role: Role): NavItem[] {
  return NAV.filter((item) => item.roles.includes(role)).map((item) => ({
    href: item.href,
    label: item.label,
    icon: item.icon,
    available: item.available,
    mobile: item.mobile,
  }));
}
