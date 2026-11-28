import { describe, expect, it } from "vitest";

import { normalizePhone, parseIdentifier } from "@/lib/auth/identifier";

describe("parseIdentifier", () => {
  it("reconhece e normaliza e-mail", () => {
    expect(parseIdentifier("  Ana@Escola.COM ")).toEqual({ kind: "email", email: "ana@escola.com" });
  });

  it("rejeita e-mail inválido", () => {
    expect(parseIdentifier("ana@")).toBeNull();
  });

  it("reconhece celular brasileiro sem DDI", () => {
    expect(parseIdentifier("(11) 98888-7777")).toEqual({ kind: "phone", phone: "+5511988887777" });
  });

  it("reconhece telefone com DDI", () => {
    expect(parseIdentifier("+55 21 3333-4444")).toEqual({ kind: "phone", phone: "+552133334444" });
    expect(parseIdentifier("5511988887777")).toEqual({ kind: "phone", phone: "+5511988887777" });
  });

  it("rejeita entradas vazias ou curtas", () => {
    expect(parseIdentifier("")).toBeNull();
    expect(parseIdentifier("12345")).toBeNull();
    expect(normalizePhone("abc")).toBeNull();
  });
});
