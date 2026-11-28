import Link from "next/link";
import { LogOut } from "lucide-react";

import { LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/app/(auth)/login/actions";
import type { SessionProfile } from "@/lib/auth/session";
import { brand } from "@/lib/config/brand";
import { t } from "@/lib/i18n";
import { navigationFor } from "@/lib/navigation";

import { MobileMenu } from "./mobile-menu";
import { MobileTabBar, NavList, NavRail } from "./nav-links";

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

/**
 * Estrutura da área logada:
 *   [trilho de ícones] [barra lateral contextual] [conteúdo]
 * No celular: barra superior + gaveta + barra inferior de abas.
 */
export function AppShell({ profile, children }: { profile: SessionProfile; children: React.ReactNode }) {
  const items = navigationFor(profile.role);

  return (
    <div className="flex h-dvh overflow-hidden">
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        {t.common.skipToContent}
      </a>

      {/* Trilho (desktop) */}
      <nav aria-label={t.nav.mainNav} className="hidden w-[72px] shrink-0 flex-col items-center gap-4 bg-rail py-3 md:flex">
        <Link href="/" aria-label={brand.name} className="rounded-xl">
          <LogoMark className="size-10" />
        </Link>
        <div className="h-px w-8 bg-rail-foreground/20" aria-hidden />
        <NavRail items={items} />
      </nav>

      {/* Barra lateral contextual (desktop largo) */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:flex">
        <div className="border-b border-sidebar-border px-4 py-3">
          <p className="truncate font-semibold">{profile.school.name}</p>
          <p className="text-xs text-muted-foreground">{brand.name}</p>
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          <NavList items={items} />
        </div>
        <div className="flex items-center gap-3 border-t border-sidebar-border p-3">
          <span
            aria-hidden
            className="flex size-9 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
          >
            {initials(profile.displayName)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{profile.displayName}</p>
            <p className="text-xs text-muted-foreground">{t.roles[profile.role]}</p>
          </div>
          <form action={signOutAction}>
            <Button type="submit" variant="ghost" size="icon" aria-label={t.common.signOut}>
              <LogOut aria-hidden />
            </Button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Barra superior (celular/tablet) */}
        <header className="flex items-center gap-2 border-b bg-card px-2 py-2 lg:hidden">
          <div className="md:hidden">
            <MobileMenu items={items} schoolName={profile.school.name} />
          </div>
          <p className="min-w-0 flex-1 truncate px-2 font-semibold">{profile.school.name}</p>
          <form action={signOutAction}>
            <Button type="submit" variant="ghost" size="icon" aria-label={t.common.signOut}>
              <LogOut aria-hidden />
            </Button>
          </form>
        </header>

        <main id="conteudo" tabIndex={-1} className="flex-1 overflow-y-auto outline-none">
          {children}
        </main>

        {/* Abas inferiores (celular) */}
        <nav aria-label={t.nav.mainNav} className="border-t bg-card md:hidden">
          <MobileTabBar items={items} />
        </nav>
      </div>
    </div>
  );
}

export function AppShellSkeleton() {
  return (
    <div className="flex h-dvh" aria-busy="true">
      <div className="hidden w-[72px] bg-rail md:block" />
      <div className="hidden w-64 border-r bg-sidebar lg:block" />
      <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">{t.common.loading}</div>
    </div>
  );
}
