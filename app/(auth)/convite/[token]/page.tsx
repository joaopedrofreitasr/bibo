import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Info } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { hashInviteToken, isWellFormedToken } from "@/lib/auth/invite-token";
import { createAdminClient } from "@/lib/supabase/admin";
import { t } from "@/lib/i18n";

import { AcceptInviteForm } from "./accept-form";

export const metadata: Metadata = { title: t.invite.title, robots: { index: false } };

export default function InvitePage({ params }: PageProps<"/convite/[token]">) {
  return (
    <Suspense fallback={<p className="text-center text-sm text-muted-foreground">{t.common.loading}</p>}>
      <InviteContent params={params} />
    </Suspense>
  );
}

async function InviteContent({ params }: Pick<PageProps<"/convite/[token]">, "params">) {
  const { token } = await params;
  const preview = isWellFormedToken(token) ? await loadPreview(token) : null;

  if (!preview) {
    return (
      <Card>
        <CardHeader>
          <CardTitle as="h1">{t.invite.invalidTitle}</CardTitle>
          <CardDescription>{t.invite.invalidBody}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline">
            <Link href="/login">{t.auth.loginTitle}</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h1">{t.invite.title}</CardTitle>
        <CardDescription>{t.invite.subtitle(preview.school_name)}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-5">
        <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 rounded-lg bg-muted p-4 text-sm">
          <dt className="text-muted-foreground">{t.invite.nameLabel}</dt>
          <dd className="font-medium">{preview.display_name}</dd>
          <dt className="text-muted-foreground">{t.invite.youAre}</dt>
          <dd>
            <Badge variant="secondary">{t.roles[preview.role]}</Badge>
          </dd>
        </dl>

        {preview.is_minor && (
          <Alert>
            <Info aria-hidden />
            <AlertDescription>{t.invite.minorNotice}</AlertDescription>
          </Alert>
        )}

        <AcceptInviteForm token={token} fixedContact={preview.email ?? preview.phone ?? null} />
      </CardContent>
    </Card>
  );
}

async function loadPreview(token: string) {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("get_invitation_preview", { p_token_hash: hashInviteToken(token) });
  if (error) return null;
  return data?.[0] ?? null;
}
