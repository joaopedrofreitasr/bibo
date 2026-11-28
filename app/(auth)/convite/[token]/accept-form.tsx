"use client";

import { useActionState } from "react";

import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n";

import { acceptInviteAction } from "./actions";

export function AcceptInviteForm({ token, fixedContact }: { token: string; fixedContact: string | null }) {
  const [state, formAction] = useActionState(acceptInviteAction, null);

  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="token" value={token} />

      <Field
        id="identifier"
        label={t.auth.identifierLabel}
        help={fixedContact ? t.invite.contactFixed : undefined}
        errors={state?.fieldErrors?.identifier}
      >
        {(props) => (
          <Input
            {...props}
            name="identifier"
            autoComplete="username"
            placeholder={t.auth.identifierPlaceholder}
            defaultValue={fixedContact ?? undefined}
            readOnly={Boolean(fixedContact)}
            required
          />
        )}
      </Field>

      <Field id="password" label={t.auth.passwordLabel} help={t.invite.passwordHint} errors={state?.fieldErrors?.password}>
        {(props) => <Input {...props} name="password" type="password" autoComplete="new-password" required />}
      </Field>

      <Field id="confirmPassword" label={t.invite.confirmPasswordLabel} errors={state?.fieldErrors?.confirmPassword}>
        {(props) => <Input {...props} name="confirmPassword" type="password" autoComplete="new-password" required />}
      </Field>

      <div className="grid gap-1">
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            name="acceptTerms"
            className="mt-0.5 size-4 accent-primary"
            aria-describedby={state?.fieldErrors?.acceptTerms ? "acceptTerms-error" : undefined}
            aria-invalid={state?.fieldErrors?.acceptTerms ? true : undefined}
            required
          />
          <span>{t.invite.acceptTerms}</span>
        </label>
        {state?.fieldErrors?.acceptTerms && (
          <p id="acceptTerms-error" className="text-sm text-destructive">
            {state.fieldErrors.acceptTerms[0]}
          </p>
        )}
      </div>

      <SubmitButton pendingLabel={t.invite.submitting} className="w-full">
        {t.invite.submit}
      </SubmitButton>
    </form>
  );
}
