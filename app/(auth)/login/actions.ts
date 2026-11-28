"use server";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { t } from "@/lib/i18n";
import { loginSchema, toFieldErrors, type FormState } from "@/lib/validation/auth";

export async function loginAction(_prev: FormState | null, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({
    identifier: formData.get("identifier"),
    password: formData.get("password"),
    next: formData.get("next") ?? undefined,
  });
  if (!parsed.success) {
    return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
  }

  const { identifier, password, next } = parsed.data;
  const supabase = await createClient();
  const { error } =
    identifier.kind === "email"
      ? await supabase.auth.signInWithPassword({ email: identifier.email, password })
      : await supabase.auth.signInWithPassword({ phone: identifier.phone, password });

  if (error) {
    // Mensagem única para não revelar se o contato existe.
    return { ok: false, message: t.auth.invalidCredentials };
  }

  redirect(next);
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
