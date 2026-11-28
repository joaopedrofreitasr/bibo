import { z } from "zod";

/**
 * Identificador de login: e-mail OU telefone.
 * Telefones brasileiros sem DDI recebem +55. Saída do telefone em E.164 (+5511999998888).
 */
export type Identifier = { kind: "email"; email: string } | { kind: "phone"; phone: string };

const emailSchema = z.email().max(254);

export function normalizePhone(raw: string): string | null {
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return null;

  let e164: string;
  if (hasPlus) {
    e164 = `+${digits}`;
  } else if (digits.length === 10 || digits.length === 11) {
    // DDD + número (fixo com 8 dígitos ou celular com 9).
    e164 = `+55${digits}`;
  } else if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")) {
    e164 = `+${digits}`;
  } else {
    return null;
  }

  return /^\+[1-9]\d{7,14}$/.test(e164) ? e164 : null;
}

export function parseIdentifier(raw: string): Identifier | null {
  const value = raw.trim();
  if (!value) return null;

  if (value.includes("@")) {
    const parsed = emailSchema.safeParse(value.toLowerCase());
    return parsed.success ? { kind: "email", email: parsed.data } : null;
  }

  const phone = normalizePhone(value);
  return phone ? { kind: "phone", phone } : null;
}
