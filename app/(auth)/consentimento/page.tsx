import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/lib/i18n";

import { ConsentForm } from "./consent-form";

export const metadata: Metadata = { title: t.consent.title };

export default function ConsentPage() {
  return (
    <Suspense fallback={<p className="text-center text-sm text-muted-foreground">{t.common.loading}</p>}>
      <ConsentContent />
    </Suspense>
  );
}

async function ConsentContent() {
  await requireRole(["guardian"]);
  const supabase = await createClient();

  const [{ data: links }, { data: consents }] = await Promise.all([
    supabase
      .from("guardians_students")
      .select("student:profiles!guardians_students_student_id_school_id_fkey(id, display_name, status)"),
    supabase.from("consents").select("student_id, type").is("revoked_at", null),
  ]);

  const students = (links ?? []).flatMap((l) => (l.student ? [l.student] : []));

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h1">{t.consent.title}</CardTitle>
        <CardDescription>{t.consent.subtitle}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6">
        {students.length === 0 && <p className="text-sm text-muted-foreground">{t.consent.noStudents}</p>}
        {students.map((student) => {
          const granted = (consents ?? []).filter((c) => c.student_id === student.id).map((c) => c.type);
          return (
            <section key={student.id} aria-labelledby={`student-${student.id}`} className="grid gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 id={`student-${student.id}`} className="font-semibold">
                  {student.display_name}
                </h2>
                <Badge variant={student.status === "active" ? "success" : "warning"}>{t.status[student.status]}</Badge>
              </div>
              <ConsentForm studentId={student.id} granted={granted} />
            </section>
          );
        })}
        <Button asChild variant="ghost">
          <Link href="/">{t.common.back}</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
