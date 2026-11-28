/**
 * Identidade da plataforma. O nome ainda pode mudar: altere aqui (ou via
 * NEXT_PUBLIC_APP_NAME) e ele muda em toda a interface.
 */
export const brand = {
  name: process.env.NEXT_PUBLIC_APP_NAME?.trim() || "Float",
  tagline: "Sua escola, conectada.",
} as const;

/** Versão vigente dos termos/política de privacidade aceitos no consentimento. */
export const POLICY_VERSION = "2026-11";
