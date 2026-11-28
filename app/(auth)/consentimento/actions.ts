"use server";

import { revalidatePath } from "next/cache";

import { POLICY_VERSION } from "@/lib/config/brand";
import { getSessionProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";
import { t } from "@/lib/i18n";
import { consentFormSchema, type FormState } from "@/lib/validation/auth";

type ConsentType = Database["public"]["Enums"]["consent_type"];
const TYPES: ConsentType[] = ["platform_use", "ai_features", "voice_features"];

/**
 * Salva as autorizações de um estudante. Toda a checagem de permissão
 * (é responsável deste aluno?) acontece no banco, em grant_consent/revoke_consent.
 */
export async function saveConsentAction(_prev: FormState | null, formData: FormData): Promise<FormState> {
  const profile = await getSessionProfile();
  if (!profile || profile.role !== "guardian" || profile.status !== "active") {
    return { ok: false, message: t.admin.notAllowed };
  }

  const parsed = consentFormSchema.safeParse({
    studentId: formData.get("studentId"),
    platform_use: formData.get("platform_use") ?? undefined,
    ai_features: formData.get("ai_features") ?? undefined,
    voice_features: formData.get("voice_features") ?? undefined,
  });
  if (!parsed.success) {
    return { ok: false, message: t.common.genericError };
  }

  const supabase = await createClient();
  const { data: active, error: loadError } = await supabase
    .from("consents")
    .select("id, type")
    .eq("student_id", parsed.data.studentId)
    .is("revoked_at", null);
  if (loadError) return { ok: false, message: t.common.genericError };

  const activeByType = new Map(active.map((c) => [c.type, c.id]));
  const wants = (type: ConsentType) => parsed.data[type] === "on";

  if (!wants("platform_use") && !activeByType.has("platform_use")) {
    return { ok: false, message: t.consent.platformRequired };
  }

  // Concede primeiro o uso da plataforma (ativa o aluno), depois os demais.
  for (const type of TYPES) {
    const consentId = activeByType.get(type);
    if (wants(type) && !consentId) {
      const { error } = await supabase.rpc("grant_consent", {
        p_student_id: parsed.data.studentId,
        p_type: type,
        p_policy_version: POLICY_VERSION,
      });
      if (error) return { ok: false, message: t.common.genericError };
    } else if (!wants(type) && consentId) {
      const { error } = await supabase.rpc("revoke_consent", { p_consent_id: consentId });
      if (error) return { ok: false, message: t.common.genericError };
    }
  }

  revalidatePath("/consentimento");
  return { ok: true, message: t.consent.saved };
}
