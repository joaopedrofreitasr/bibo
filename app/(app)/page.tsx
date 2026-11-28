import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, LifeBuoy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { isManager } from "@/lib/auth/roles";
import { requireActiveProfile } from "@/lib/auth/session";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t.nav.home };

export default function HomePage() {
  return (
    <div className="mx-auto grid w-full max-w-5xl gap-6 p-4 md:p-8">
      <Suspense fallback={<p className="text-sm text-muted-foreground">{t.common.loading}</p>}>
        <HomeContent />
      </Suspense>
    </div>
  );
}

async function HomeContent() {
  const profile = await requireActiveProfile();
  const firstName = profile.displayName.split(/\s+/)[0] ?? profile.displayName;

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">{profile.school.name}</p>
          <h1 className="text-2xl font-semibold tracking-tight">{t.home.greeting(firstName)}</h1>
        </div>
        {profile.role === "student" && (
          <Tooltip>
            <TooltipTrigger asChild>
              {/* Botão de ajuda sempre visível; o canal sigiloso chega na etapa de bem-estar. */}
              <Button variant="outline" aria-disabled="true" className="cursor-not-allowed">
                <LifeBuoy aria-hidden />
                {t.home.helpButton}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t.home.helpComingSoon}</TooltipContent>
          </Tooltip>
        )}
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="size-5 text-primary" aria-hidden />
            {t.home.today}
          </CardTitle>
          <CardDescription>{t.home.emptyToday}</CardDescription>
        </CardHeader>
      </Card>

      {profile.role === "guardian" && (
        <Card>
          <CardHeader>
            <CardTitle>{t.consent.title}</CardTitle>
            <CardDescription>{t.consent.subtitle}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/consentimento">
                {t.nav.guardian}
                <ArrowRight aria-hidden />
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {isManager(profile.role) && (
        <Card>
          <CardHeader>
            <CardTitle>{t.admin.invitesTitle}</CardTitle>
            <CardDescription>{t.admin.invitesSubtitle}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/admin/convites">
                {t.admin.newInvite}
                <ArrowRight aria-hidden />
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </>
  );
}
