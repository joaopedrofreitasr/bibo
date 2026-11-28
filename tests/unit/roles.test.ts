import { describe, expect, it } from "vitest";

import { ROLES, canInvite, invitableRoles, isStaff } from "@/lib/auth/roles";
import { navigationFor } from "@/lib/navigation";

describe("invitableRoles (espelho de private.can_invite)", () => {
  it("admin convida qualquer papel", () => {
    expect(invitableRoles("admin")).toEqual([...ROLES]);
  });

  it("direção não convida admin", () => {
    expect(canInvite("director", "admin")).toBe(false);
    expect(canInvite("director", "teacher")).toBe(true);
  });

  it("secretaria e coordenação convidam alunos, responsáveis e professores", () => {
    for (const r of ["secretary", "coordinator"] as const) {
      expect(invitableRoles(r).sort()).toEqual(["guardian", "student", "teacher"]);
    }
  });

  it("professores, alunos e responsáveis não convidam", () => {
    for (const r of ["teacher", "student", "guardian"] as const) {
      expect(invitableRoles(r)).toEqual([]);
    }
  });
});

describe("navegação por papel", () => {
  it("aluno não vê administração nem sala dos professores", () => {
    const hrefs = navigationFor("student").map((i) => i.href);
    expect(hrefs).not.toContain("/admin/convites");
    expect(hrefs).not.toContain("/channels/equipe");
  });

  it("responsável vê a área de consentimento", () => {
    expect(navigationFor("guardian").map((i) => i.href)).toContain("/consentimento");
  });

  it("equipe vê a sala dos professores", () => {
    expect(isStaff("teacher")).toBe(true);
    expect(navigationFor("teacher").map((i) => i.href)).toContain("/channels/equipe");
  });

  it("barra inferior do celular tem no máximo 5 itens", () => {
    for (const r of ROLES) {
      expect(navigationFor(r).filter((i) => i.mobile).length).toBeLessThanOrEqual(5);
    }
  });
});
