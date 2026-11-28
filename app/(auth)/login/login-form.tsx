"use client";

import { useActionState } from "react";

import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n";

import { loginAction } from "./actions";

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const [state, formAction] = useActionState(loginAction, null);

  return (
    <form action={formAction} className="grid gap-4" noValidate>
      {notice && <FormMessage state={{ ok: false, message: notice }} />}
      <FormMessage state={state} />
      <input type="hidden" name="next" value={next ?? ""} />
      <Field id="identifier" label={t.auth.identifierLabel} errors={state?.fieldErrors?.identifier}>
        {(props) => (
          <Input
            {...props}
            name="identifier"
            autoComplete="username"
            inputMode="email"
            placeholder={t.auth.identifierPlaceholder}
            required
          />
        )}
      </Field>
      <Field id="password" label={t.auth.passwordLabel} errors={state?.fieldErrors?.password}>
        {(props) => <Input {...props} name="password" type="password" autoComplete="current-password" required />}
      </Field>
      <SubmitButton pendingLabel={t.auth.submittingLogin} className="w-full">
        {t.auth.submitLogin}
      </SubmitButton>
    </form>
  );
}
