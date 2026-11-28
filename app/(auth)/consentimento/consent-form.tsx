"use client";

import { useActionState } from "react";

import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { t } from "@/lib/i18n";

import { saveConsentAction } from "./actions";

type ConsentKey = "platform_use" | "ai_features" | "voice_features";

const OPTIONS: { key: ConsentKey; label: string; help: string }[] = [
  { key: "platform_use", label: t.consent.platformUse, help: t.consent.platformUseHelp },
  { key: "ai_features", label: t.consent.aiFeatures, help: t.consent.aiFeaturesHelp },
  { key: "voice_features", label: t.consent.voiceFeatures, help: t.consent.voiceFeaturesHelp },
];

export function ConsentForm({ studentId, granted }: { studentId: string; granted: ConsentKey[] }) {
  const [state, formAction] = useActionState(saveConsentAction, null);

  return (
    <form action={formAction} className="grid gap-4">
      <input type="hidden" name="studentId" value={studentId} />
      <fieldset className="grid gap-3">
        <legend className="sr-only">{t.consent.title}</legend>
        {OPTIONS.map((opt) => {
          const id = `${studentId}-${opt.key}`;
          return (
            <div key={opt.key} className="flex items-start gap-3 rounded-lg border p-3">
              <input
                id={id}
                type="checkbox"
                name={opt.key}
                defaultChecked={granted.includes(opt.key)}
                aria-describedby={`${id}-help`}
                className="mt-0.5 size-4 accent-primary"
              />
              <div className="grid gap-1">
                <label htmlFor={id} className="text-sm font-medium">
                  {opt.label}
                </label>
                <p id={`${id}-help`} className="text-xs text-muted-foreground">
                  {opt.help}
                </p>
              </div>
            </div>
          );
        })}
      </fieldset>
      <FormMessage state={state} />
      <SubmitButton pendingLabel={t.consent.submitting}>{t.consent.submit}</SubmitButton>
    </form>
  );
}
