"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { t } from "@/lib/i18n";
import type { NavItem } from "@/lib/navigation";
import { cn } from "@/lib/utils";

import { NavIcon } from "./nav-icon";

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Trilho vertical de ícones (desktop), estilo Slack/Discord. */
export function NavRail({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <ul className="flex flex-col items-center gap-2">
      {items.map((item) => {
        const active = isActive(pathname, item.href);
        const label = item.available ? item.label : `${item.label} · ${t.common.comingSoon}`;
        return (
          <li key={item.href}>
            <Tooltip>
              <TooltipTrigger asChild>
                {item.available ? (
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    aria-label={item.label}
                    className={cn(
                      "flex size-11 items-center justify-center rounded-xl text-rail-foreground transition-colors hover:bg-rail-active/60 hover:text-rail-active-foreground",
                      active && "bg-rail-active text-rail-active-foreground",
                    )}
                  >
                    <NavIcon name={item.icon} className="size-5" />
                  </Link>
                ) : (
                  <span
                    role="link"
                    aria-disabled="true"
                    aria-label={label}
                    tabIndex={0}
                    className="flex size-11 cursor-not-allowed items-center justify-center rounded-xl text-rail-foreground/45"
                  >
                    <NavIcon name={item.icon} className="size-5" />
                  </span>
                )}
              </TooltipTrigger>
              <TooltipContent side="right">{label}</TooltipContent>
            </Tooltip>
          </li>
        );
      })}
    </ul>
  );
}

/** Lista com rótulos (gaveta do celular). */
export function NavList({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <ul className="grid gap-1">
      {items.map((item) => {
        const active = isActive(pathname, item.href);
        const content = (
          <>
            <NavIcon name={item.icon} className="size-4" />
            <span className="flex-1">{item.label}</span>
            {!item.available && <span className="text-xs text-muted-foreground">{t.common.comingSoon}</span>}
          </>
        );
        return (
          <li key={item.href}>
            {item.available ? (
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm hover:bg-accent",
                  active && "bg-accent font-medium text-accent-foreground",
                )}
              >
                {content}
              </Link>
            ) : (
              <span aria-disabled="true" className="flex items-center gap-3 rounded-md px-3 py-2 text-sm opacity-60">
                {content}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Barra inferior do celular (PWA), com até 5 atalhos. */
export function MobileTabBar({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const tabs = items.filter((i) => i.mobile).slice(0, 5);
  return (
    <ul className="grid" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
      {tabs.map((item) => {
        const active = isActive(pathname, item.href);
        const inner = (
          <>
            <NavIcon name={item.icon} className="size-5" />
            <span className="text-[11px] leading-none">{item.label}</span>
          </>
        );
        return (
          <li key={item.href}>
            {item.available ? (
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-1 py-2 text-muted-foreground",
                  active && "text-primary",
                )}
              >
                {inner}
              </Link>
            ) : (
              <span
                aria-disabled="true"
                aria-label={`${item.label} · ${t.common.comingSoon}`}
                className="flex flex-col items-center gap-1 py-2 text-muted-foreground/50"
              >
                {inner}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
