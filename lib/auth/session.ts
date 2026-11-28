import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import type { ProfileStatus, Role } from "@/lib/auth/roles";

export type SessionProfile = {
  id: string;
  displayName: string;
  role: Role;
  status: ProfileStatus;
  school: { id: string; name: string };
};

/**
 * Perfil do usuário logado (ou null). Memoizado por requisição.
 * Retorna apenas campos não sensíveis — seguro para passar à UI.
 */
export const getSessionProfile = cache(async (): Promise<SessionProfile | null> => {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select("id, display_name, role, status, school:schools!inner(id, name)")
    .eq("id", userId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error || !data) return null;

  const school = Array.isArray(data.school) ? data.school[0] : data.school;
  if (!school) return null;

  return {
    id: data.id,
    displayName: data.display_name,
    role: data.role as Role,
    status: data.status as ProfileStatus,
    school: { id: school.id, name: school.name },
  };
});

/**
 * Exige um perfil ATIVO. Redireciona conforme a situação:
 * sem sessão → login; aluno pendente → aguardando consentimento.
 */
export async function requireActiveProfile(): Promise<SessionProfile> {
  const profile = await getSessionProfile();
  if (!profile) redirect("/login");
  if (profile.status === "pending_consent") redirect("/aguardando-consentimento");
  if (profile.status === "suspended") redirect("/login?erro=suspenso");
  return profile;
}

/** Exige perfil ativo com um dos papéis informados; senão volta ao início. */
export async function requireRole(roles: readonly Role[]): Promise<SessionProfile> {
  const profile = await requireActiveProfile();
  if (!roles.includes(profile.role)) redirect("/");
  return profile;
}
