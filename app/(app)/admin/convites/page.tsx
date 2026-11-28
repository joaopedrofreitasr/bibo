import type { Metadata } from "next";
import { Suspense } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MANAGER_ROLES, invitableRoles } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/lib/i18n";

import { revokeInviteAction } from "./actions";
import { InviteForm } from "./invite-form";

export const metadata: Metadata = { title: t.admin.invitesTitle };

const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" });

export default function InvitesPage() {
  return (
    <div className="mx-auto grid w-full max-w-4xl gap-6 p-4 md:p-8">
      <header>
        <p className="text-sm text-muted-foreground">{t.admin.title}</p>
        <h1 className="text-2xl font-semibold tracking-tight">{t.admin.invitesTitle}</h1>
      </header>
      <Suspense fallback={<p className="text-sm text-muted-foreground">{t.common.loading}</p>}>
        <InvitesContent />
      </Suspense>
    </div>
  );
}

async function InvitesContent() {
  const profile = await requireRole(MANAGER_ROLES);
  const supabase = await createClient();

  const [{ data: students }, invites] = await Promise.all([
    supabase.from("profiles").select("id, display_name").eq("role", "student").is("deleted_at", null).order("display_name"),
    loadRecentInvites(supabase),
  ]);

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>{t.admin.newInvite}</CardTitle>
          <CardDescription>{t.admin.invitesSubtitle}</CardDescription>
        </CardHeader>
        <CardContent>
          <InviteForm
            roles={invitableRoles(profile.role)}
            students={(students ?? []).map((s) => ({ id: s.id, name: s.display_name }))}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.admin.recent}</CardTitle>
        </CardHeader>
        <CardContent>
          {!invites.length ? (
            <p className="text-sm text-muted-foreground">{t.admin.noInvites}</p>
          ) : (
            <ul className="divide-y">
              {invites.map((inv) => {
                const pending = inv.status === "pending";
                return (
                  <li key={inv.id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{inv.display_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {t.roles[inv.role]}
                        {pending && ` · ${t.admin.expiresOn(dateFormat.format(new Date(inv.expires_at)))}`}
                      </p>
                    </div>
                    {inv.status === "accepted" && <Badge variant="success">{t.admin.statusAccepted}</Badge>}
                    {inv.status === "revoked" && <Badge variant="destructive">{t.admin.statusRevoked}</Badge>}
                    {inv.status === "expired" && <Badge variant="outline">{t.admin.statusExpired}</Badge>}
                    {pending && (
                      <>
                        <Badge variant="warning">{t.admin.statusPending}</Badge>
                        <form action={revokeInviteAction}>
                          <input type="hidden" name="invitationId" value={inv.id} />
                          <Button type="submit" variant="ghost" size="sm">
                            {t.admin.revoke}
                          </Button>
                        </form>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}

type InviteStatus = "pending" | "accepted" | "revoked" | "expired";

async function loadRecentInvites(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data } = await supabase
    .from("invitations")
    .select("id, role, display_name, expires_at, accepted_at, revoked_at, created_at")
    .order("created_at", { ascending: false })
    .limit(20);

  const now = Date.now();
  return (data ?? []).map((inv) => {
    const status: InviteStatus = inv.accepted_at
      ? "accepted"
      : inv.revoked_at
        ? "revoked"
        : new Date(inv.expires_at).getTime() <= now
          ? "expired"
          : "pending";
    return { ...inv, status };
  });
}
