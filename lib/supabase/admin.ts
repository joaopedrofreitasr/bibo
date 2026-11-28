import "server-only";
import { createClient } from "@supabase/supabase-js";

import { publicEnv } from "@/lib/env";
import { serverEnv } from "@/lib/env.server";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Cliente com service_role: IGNORA RLS. Uso restrito a fluxos de servidor que
 * fazem a própria checagem (ex.: aceite de convite, antes de existir sessão).
 * Nunca use para ler dados em nome de um usuário logado.
 */
export function createAdminClient() {
  return createClient<Database>(publicEnv().NEXT_PUBLIC_SUPABASE_URL, serverEnv().SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
