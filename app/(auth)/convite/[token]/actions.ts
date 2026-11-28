"use server";

import { redirect } from "next/navigation";

import { POLICY_VERSION } from "@/lib/config/brand";
import { hashInviteToken } from "@/lib/auth/invite-token";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/lib/i18n";
import { acceptInviteSchema, toFieldErrors, type FormState } from "@/lib/validation/auth";

/**
 * Aceite de convite. Roda no servidor com service_role porque ainda não existe
 * sessão; a autorização é o próprio token (validado e consumido de forma
 * atômica em public.accept_invitation).
 */
export async function acceptInviteAction(_prev: FormState | null, formData: FormData): Promise<FormState> {
  const parsed = acceptInviteSchema.safeParse({
    token: formData.get("token"),
    identifier: formData.get("identifier"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
    acceptTerms: formData.get("acceptTerms") ?? undefined,
  });
  if (!parsed.success) {
    return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
  }

  const { token, identifier, password } = parsed.data;
  const tokenHash = hashInviteToken(token);
  const admin = createAdminClient();

  const { data: previewRows, error: previewError } = await admin.rpc("get_invitation_preview", {
    p_token_hash: tokenHash,
  });
  const preview = previewRows?.[0];
  if (previewError || !preview) {
    return { ok: false, message: t.invite.invalidBody };
  }

  // Convite com contato fixo exige exatamente aquele contato.
  if (
    (preview.email && (identifier.kind !== "email" || identifier.email !== preview.email)) ||
    (preview.phone && (identifier.kind !== "phone" || identifier.phone !== preview.phone))
  ) {
    return { ok: false, fieldErrors: { identifier: [t.invite.contactMismatch] } };
  }

  const { data: created, error: createError } = await admin.auth.admin.createUser(
    identifier.kind === "email"
      ? { email: identifier.email, password, email_confirm: true }
      : { phone: identifier.phone, password, phone_confirm: true },
  );

  if (createError || !created.user) {
    const code = createError?.code;
    if (code === "email_exists" || code === "phone_exists" || code === "user_already_exists") {
      return { ok: false, fieldErrors: { identifier: [t.invite.contactInUse] } };
    }
    if (code === "weak_password") {
      return { ok: false, fieldErrors: { password: [t.invite.weakPassword] } };
    }
    return { ok: false, message: t.common.genericError };
  }

  const { error: acceptError } = await admin.rpc("accept_invitation", {
    p_token_hash: tokenHash,
    p_user_id: created.user.id,
    p_accept_terms: true,
    p_policy_version: POLICY_VERSION,
  });

  if (acceptError) {
    // Compensação: não deixa usuário órfão sem perfil.
    await admin.auth.admin.deleteUser(created.user.id);
    return { ok: false, message: t.invite.invalidBody };
  }

  const supabase = await createClient();
  const { error: signInError } =
    identifier.kind === "email"
      ? await supabase.auth.signInWithPassword({ email: identifier.email, password })
      : await supabase.auth.signInWithPassword({ phone: identifier.phone, password });

  redirect(signInError ? "/login" : "/");
}
