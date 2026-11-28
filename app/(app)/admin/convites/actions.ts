"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { generateInviteToken, hashInviteToken } from "@/lib/auth/invite-token";
import { canInvite } from "@/lib/auth/roles";
import { getSessionProfile } from "@/lib/auth/session";
import { appUrl } from "@/lib/env.server";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/lib/i18n";
import { createInviteSchema, toFieldErrors, type FormState } from "@/lib/validation/auth";

export type CreateInviteState = FormState & { inviteUrl?: string };

const DAY_MS = 24 * 60 * 60 * 1000;

export async function createInviteAction(
  _prev: CreateInviteState | null,
  formData: FormData,
): Promise<CreateInviteState> {
  const profile = await getSessionProfile();
  if (!profile || profile.status !== "active") return { ok: false, message: t.admin.notAllowed };

  const parsed = createInviteSchema.safeParse({
    role: formData.get("role"),
    displayName: formData.get("displayName"),
    email: formData.get("email") ?? undefined,
    phone: formData.get("phone") ?? undefined,
    birthDate: formData.get("birthDate") ?? undefined,
    studentId: formData.get("studentId") ?? undefined,
    expiresInDays: formData.get("expiresInDays") ?? undefined,
  });
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error) };

  const input = parsed.data;
  // Espelho da regra do banco, só para dar uma mensagem melhor. O RLS decide.
  if (!canInvite(profile.role, input.role)) return { ok: false, message: t.admin.notAllowed };

  const token = generateInviteToken();
  const supabase = await createClient();
  const { error } = await supabase.from("invitations").insert({
    school_id: profile.school.id,
    role: input.role,
    display_name: input.displayName,
    email: input.email ?? null,
    phone: input.phone ?? null,
    birth_date: input.birthDate ?? null,
    student_id: input.studentId ?? null,
    token_hash: hashInviteToken(token),
    expires_at: new Date(Date.now() + input.expiresInDays * DAY_MS).toISOString(),
    created_by: profile.id,
  });

  if (error) {
    return { ok: false, message: error.code === "42501" ? t.admin.notAllowed : t.common.genericError };
  }

  revalidatePath("/admin/convites");
  // O token em claro só existe nesta resposta; o banco guarda apenas o hash.
  return { ok: true, message: t.admin.createdTitle, inviteUrl: `${appUrl()}/convite/${token}` };
}

export async function revokeInviteAction(formData: FormData) {
  const id = z.uuid().safeParse(formData.get("invitationId"));
  if (!id.success) return;

  const supabase = await createClient();
  await supabase.rpc("revoke_invitation", { p_invitation_id: id.data });
  revalidatePath("/admin/convites");
}
