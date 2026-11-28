import type { Metadata } from "next";
import { Suspense } from "react";

import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { t } from "@/lib/i18n";

import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: t.auth.loginTitle };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h1">{t.auth.loginTitle}</CardTitle>
        <CardDescription>{t.auth.loginSubtitle}</CardDescription>
      </CardHeader>
      <CardContent>
        <Suspense fallback={<p className="text-sm text-muted-foreground">{t.common.loading}</p>}>
          <LoginFormWithParams searchParams={searchParams} />
        </Suspense>
      </CardContent>
      <CardFooter>
        <p className="text-xs text-muted-foreground">{t.auth.noAccount}</p>
      </CardFooter>
    </Card>
  );
}

async function LoginFormWithParams({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : undefined;
  const notice = params.erro === "suspenso" ? t.auth.suspended : undefined;
  return <LoginForm next={next} notice={notice} />;
}
