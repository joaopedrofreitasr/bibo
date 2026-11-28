import { z } from "zod";

import { parseIdentifier } from "@/lib/auth/identifier";
import { ROLES } from "@/lib/auth/roles";
import { t } from "@/lib/i18n";

const identifier = z
  .string()
  .trim()
  .min(1, t.auth.invalidIdentifier)
  .max(254, t.auth.invalidIdentifier)
  .transform((value, ctx) => {
    const parsed = parseIdentifier(value);
    if (!parsed) {
      ctx.addIssue({ code: "custom", message: t.auth.invalidIdentifier });
      return z.NEVER;
    }
    return parsed;
  });

export const loginSchema = z.object({
  identifier,
  password: z.string().min(1, t.auth.passwordRequired).max(128),
  next: z
    .string()
    .optional()
    // Só caminhos internos, para evitar open redirect.
    .transform((v) => (v && /^\/(?!\/)[\w\-/]*$/.test(v) ? v : "/")),
});

/** Mesma regra configurada no Supabase Auth (8+ caracteres, letras e números). */
export const passwordSchema = z
  .string()
  .min(8, t.invite.weakPassword)
  .max(128, t.invite.weakPassword)
  .regex(/[A-Za-z]/, t.invite.weakPassword)
  .regex(/\d/, t.invite.weakPassword);

export const acceptInviteSchema = z
  .object({
    token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
    identifier,
    password: passwordSchema,
    confirmPassword: z.string(),
    acceptTerms: z.literal("on", { error: t.invite.termsRequired }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: t.invite.passwordMismatch,
  });

const isoDate = z.iso.date();

function age(birth: string, today = new Date()): number {
  const b = new Date(`${birth}T00:00:00Z`);
  let years = today.getUTCFullYear() - b.getUTCFullYear();
  const m = today.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && today.getUTCDate() < b.getUTCDate())) years--;
  return years;
}

export const createInviteSchema = z
  .object({
    role: z.enum(ROLES),
    displayName: z.string().trim().min(1, t.admin.invalidName).max(80, t.admin.invalidName),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .optional()
      .transform((v) => v || undefined)
      .pipe(z.email(t.admin.invalidEmail).max(254).optional()),
    phone: z
      .string()
      .trim()
      .optional()
      .transform((v, ctx) => {
        if (!v) return undefined;
        const parsed = parseIdentifier(v);
        if (parsed?.kind !== "phone") {
          ctx.addIssue({ code: "custom", message: t.admin.invalidPhone });
          return z.NEVER;
        }
        return parsed.phone;
      }),
    birthDate: z
      .string()
      .optional()
      .transform((v) => v || undefined)
      .pipe(isoDate.optional()),
    studentId: z
      .string()
      .optional()
      .transform((v) => v || undefined)
      .pipe(z.uuid().optional()),
    expiresInDays: z.coerce.number().int().min(1).max(30).default(7),
  })
  .superRefine((d, ctx) => {
    if (d.role === "student") {
      const years = d.birthDate ? age(d.birthDate) : NaN;
      if (!d.birthDate || Number.isNaN(years) || years < 5 || years > 100) {
        ctx.addIssue({ code: "custom", path: ["birthDate"], message: t.admin.invalidBirthDate });
      }
    }
    if (d.role === "guardian" && !d.studentId) {
      ctx.addIssue({ code: "custom", path: ["studentId"], message: t.admin.studentRequired });
    }
  })
  // Campos que não se aplicam ao papel são descartados.
  .transform((d) => ({
    ...d,
    birthDate: d.role === "student" ? d.birthDate : undefined,
    studentId: d.role === "guardian" ? d.studentId : undefined,
  }));

export const consentFormSchema = z.object({
  studentId: z.uuid(),
  platform_use: z.literal("on").optional(),
  ai_features: z.literal("on").optional(),
  voice_features: z.literal("on").optional(),
});

export type FieldErrors = Partial<Record<string, string[]>>;

/** Estado devolvido pelas Server Actions para os formulários. */
export type FormState = {
  ok: boolean;
  message?: string;
  fieldErrors?: FieldErrors;
};

export function toFieldErrors(error: z.ZodError): FieldErrors {
  return z.flattenError(error).fieldErrors as FieldErrors;
}
