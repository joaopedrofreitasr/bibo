import { createHash, randomBytes } from "node:crypto";

/** Token de convite: 32 bytes aleatórios em base64url (vai apenas no link). */
export function generateInviteToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Só o hash SHA-256 (hex) é guardado no banco. */
export function hashInviteToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function isWellFormedToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(token);
}
