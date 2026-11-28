"use client";

import { useActionState, useState } from "react";
import { Check, Copy } from "lucide-react";

import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { Role } from "@/lib/auth/roles";
import { t } from "@/lib/i18n";

import { createInviteAction } from "./actions";

const EXPIRY_OPTIONS = [1, 7, 14, 30];

export function InviteForm({ roles, students }: { roles: Role[]; students: { id: string; name: string }[] }) {
  const [state, formAction] = useActionState(createInviteAction, null);
  const [role, setRole] = useState<Role>(roles.includes("student") ? "student" : (roles[0] ?? "student"));
  const errors = state?.fieldErrors;

  return (
    <div className="grid gap-6">
      <form action={formAction} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field id="role" label={t.admin.roleLabel} errors={errors?.role}>
          {(props) => (
            <NativeSelect {...props} name="role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
              {roles.map((r) => (
                <option key={r} value={r}>
                  {t.roles[r]}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>

        <Field id="displayName" label={t.admin.displayNameLabel} errors={errors?.displayName}>
          {(props) => <Input {...props} name="displayName" maxLength={80} autoComplete="off" required />}
        </Field>

        {role === "student" && (
          <Field
            id="birthDate"
            label={t.admin.birthDateLabel}
            help={t.admin.birthDateHelp}
            errors={errors?.birthDate}
            className="sm:col-span-2"
          >
            {(props) => <Input {...props} name="birthDate" type="date" required />}
          </Field>
        )}

        {role === "guardian" && (
          <Field id="studentId" label={t.admin.studentLabel} errors={errors?.studentId} className="sm:col-span-2">
            {(props) => (
              <NativeSelect {...props} name="studentId" defaultValue="" required>
                <option value="" disabled>
                  {t.admin.studentPlaceholder}
                </option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
        )}

        <Field id="email" label={t.admin.emailLabel} help={t.admin.contactHelp} errors={errors?.email}>
          {(props) => <Input {...props} name="email" type="email" autoComplete="off" />}
        </Field>

        <Field id="phone" label={t.admin.phoneLabel} errors={errors?.phone}>
          {(props) => <Input {...props} name="phone" type="tel" autoComplete="off" />}
        </Field>

        <Field id="expiresInDays" label={t.admin.expiresLabel} errors={errors?.expiresInDays}>
          {(props) => (
            <NativeSelect {...props} name="expiresInDays" defaultValue="7">
              {EXPIRY_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {t.admin.days(d)}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>

        <div className="flex items-end sm:col-span-2">
          <SubmitButton pendingLabel={t.admin.creating}>{t.admin.create}</SubmitButton>
        </div>
      </form>

      {state && !state.ok && <FormMessage state={state} />}
      {state?.ok && state.inviteUrl && <InviteLink url={state.inviteUrl} />}
    </div>
  );
}

function InviteLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="grid gap-2 rounded-lg border border-success/40 bg-success/5 p-4" role="status">
      <p className="font-medium">{t.admin.createdTitle}</p>
      <p className="text-sm text-muted-foreground">{t.admin.createdBody}</p>
      <div className="flex gap-2">
        <Input readOnly value={url} aria-label={t.admin.createdTitle} onFocus={(e) => e.currentTarget.select()} />
        <Button
          type="button"
          variant="outline"
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            setCopied(true);
          }}
        >
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          {copied ? t.admin.copied : t.admin.copy}
        </Button>
      </div>
    </div>
  );
}
