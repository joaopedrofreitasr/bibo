import { AlertCircle, CheckCircle2 } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import type { FormState } from "@/lib/validation/auth";

/** Mensagem geral do formulário, anunciada ao leitor de tela. */
export function FormMessage({ state }: { state: FormState | null }) {
  if (!state?.message) return null;
  return (
    <Alert variant={state.ok ? "success" : "destructive"} aria-live="polite">
      {state.ok ? <CheckCircle2 aria-hidden /> : <AlertCircle aria-hidden />}
      <AlertDescription>{state.message}</AlertDescription>
    </Alert>
  );
}
