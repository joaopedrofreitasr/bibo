import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Hourglass } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getSessionProfile } from "@/lib/auth/session";
import { t } from "@/lib/i18n";

import { signOutAction } from "../login/actions";

export const metadata: Metadata = { title: t.consent.pendingTitle };

export default function PendingConsentPage() {
  return (
    <Suspense fallback={<p className="text-center text-sm text-muted-foreground">{t.common.loading}</p>}>
      <PendingConsent />
    </Suspense>
  );
}

async function PendingConsent() {
  const profile = await getSessionProfile();
  if (!profile) redirect("/login");
  if (profile.status !== "pending_consent") redirect("/");

  return (
    <Card>
      <CardHeader className="justify-items-center text-center">
        <Hourglass className="size-10 text-primary" aria-hidden />
        <CardTitle as="h1">{t.consent.pendingTitle}</CardTitle>
        <CardDescription>{t.consent.pendingBody}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 sm:flex-row sm:justify-center">
        <Button asChild>
          <Link href="/aguardando-consentimento">{t.consent.pendingRefresh}</Link>
        </Button>
        <form action={signOutAction}>
          <Button type="submit" variant="ghost" className="w-full">
            {t.common.signOut}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
