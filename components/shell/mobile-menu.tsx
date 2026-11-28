"use client";

import { useState } from "react";
import { Menu } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { t } from "@/lib/i18n";
import type { NavItem } from "@/lib/navigation";

import { NavList } from "./nav-links";

export function MobileMenu({ items, schoolName }: { items: NavItem[]; schoolName: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t.common.openMenu}>
          <Menu aria-hidden />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" closeLabel={t.common.close} className="p-4">
        <SheetTitle>{schoolName}</SheetTitle>
        <SheetDescription className="sr-only">{t.nav.mainNav}</SheetDescription>
        <nav aria-label={t.nav.mainNav}>
          <NavList items={items} onNavigate={() => setOpen(false)} />
        </nav>
      </SheetContent>
    </Sheet>
  );
}
