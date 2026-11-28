/**
 * Papéis e regras de permissão espelhadas do banco.
 * A fonte da verdade é o RLS (supabase/migrations); isto serve só para a UI
 * esconder o que o usuário não pode fazer.
 */
export const ROLES = ["student", "guardian", "teacher", "coordinator", "director", "secretary", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const STAFF_ROLES = ["teacher", "coordinator", "director", "secretary", "admin"] as const satisfies readonly Role[];
export const MANAGER_ROLES = ["coordinator", "director", "secretary", "admin"] as const satisfies readonly Role[];

export type ProfileStatus = "pending_consent" | "active" | "suspended";

export function isStaff(role: Role): boolean {
  return (STAFF_ROLES as readonly Role[]).includes(role);
}

export function isManager(role: Role): boolean {
  return (MANAGER_ROLES as readonly Role[]).includes(role);
}

/** Espelho de private.can_invite() no banco. */
export function invitableRoles(inviter: Role): Role[] {
  switch (inviter) {
    case "admin":
      return [...ROLES];
    case "director":
      return ROLES.filter((r) => r !== "admin");
    case "secretary":
    case "coordinator":
      return ["student", "guardian", "teacher"];
    default:
      return [];
  }
}

export function canInvite(inviter: Role, target: Role): boolean {
  return invitableRoles(inviter).includes(target);
}
