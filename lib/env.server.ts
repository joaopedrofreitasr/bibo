import "server-only";
import { z } from "zod";

/** Segredos do servidor. Nunca importe este arquivo em Client Components. */
const serverSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
});

export function serverEnv() {
  return serverSchema.parse({
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  });
}

/** URL pública da aplicação (usada para montar links de convite). */
export function appUrl(): string {
  return z.url().default("http://localhost:3000").parse(process.env.APP_URL || undefined).replace(/\/+$/, "");
}
