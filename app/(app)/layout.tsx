import { Suspense } from "react";

import { AppShell, AppShellSkeleton } from "@/components/shell/app-shell";
import { requireActiveProfile } from "@/lib/auth/session";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<AppShellSkeleton />}>
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}

async function AuthenticatedShell({ children }: { children: React.ReactNode }) {
  const profile = await requireActiveProfile();
  return <AppShell profile={profile}>{children}</AppShell>;
}
