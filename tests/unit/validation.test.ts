import { describe, expect, it } from "vitest";

import { hashInviteToken, generateInviteToken, isWellFormedToken } from "@/lib/auth/invite-token";
import { acceptInviteSchema, createInviteSchema, loginSchema } from "@/lib/validation/auth";

describe("loginSchema", () => {
  it("só aceita redirecionamentos internos", () => {
    const base = { identifier: "a@b.com", password: "x" };
    expect(loginSchema.parse({ ...base, next: "/admin/convites" }).next).toBe("/admin/convites");
    expect(loginSchema.parse({ ...base, next: "//evil.com" }).next).toBe("/");
    expect(loginSchema.parse({ ...base, next: "https://evil.com" }).next).toBe("/");
  });
});

describe("acceptInviteSchema", () => {
  const token = generateInviteToken();
  const valid = {
    token,
    identifier: "aluno@escola.com",
    password: "senha1234",
    confirmPassword: "senha1234",
    acceptTerms: "on",
  };

  it("aceita dados válidos", () => {
    expect(acceptInviteSchema.safeParse(valid).success).toBe(true);
  });

  it("exige senha forte, confirmação e aceite dos termos", () => {
    expect(acceptInviteSchema.safeParse({ ...valid, password: "curta", confirmPassword: "curta" }).success).toBe(false);
    expect(acceptInviteSchema.safeParse({ ...valid, password: "somenteletras", confirmPassword: "somenteletras" }).success).toBe(false);
    expect(acceptInviteSchema.safeParse({ ...valid, confirmPassword: "outra1234" }).success).toBe(false);
    expect(acceptInviteSchema.safeParse({ ...valid, acceptTerms: undefined }).success).toBe(false);
  });
});

describe("createInviteSchema", () => {
  it("exige data de nascimento para aluno", () => {
    expect(createInviteSchema.safeParse({ role: "student", displayName: "Ana" }).success).toBe(false);
    expect(createInviteSchema.safeParse({ role: "student", displayName: "Ana", birthDate: "2010-05-01" }).success).toBe(true);
  });

  it("exige estudante para responsável", () => {
    expect(createInviteSchema.safeParse({ role: "guardian", displayName: "Mãe" }).success).toBe(false);
  });

  it("descarta campos que não se aplicam ao papel", () => {
    const r = createInviteSchema.parse({ role: "teacher", displayName: "Prof", birthDate: "1990-01-01" });
    expect(r.birthDate).toBeUndefined();
  });

  it("normaliza telefone e limita a validade", () => {
    const r = createInviteSchema.parse({ role: "teacher", displayName: "Prof", phone: "(11) 98888-7777" });
    expect(r.phone).toBe("+5511988887777");
    expect(r.expiresInDays).toBe(7);
    expect(createInviteSchema.safeParse({ role: "teacher", displayName: "Prof", expiresInDays: "90" }).success).toBe(false);
  });
});

describe("token de convite", () => {
  it("gera token bem formado e hash SHA-256 estável", () => {
    const token = generateInviteToken();
    expect(isWellFormedToken(token)).toBe(true);
    expect(hashInviteToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashInviteToken(token)).toBe(hashInviteToken(token));
  });
});
