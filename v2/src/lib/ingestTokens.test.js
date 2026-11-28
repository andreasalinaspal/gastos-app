import { describe, it, expect } from "vitest";
import { generaToken, hashTokenHex } from "./ingestTokens";
import { hashToken } from "./ingestAuth";

describe("tokens de ingesta", () => {
  it("el token generado tiene prefijo y es distinto cada vez", () => {
    const a = generaToken(), b = generaToken();
    expect(a).toMatch(/^qori_[A-Za-z0-9_-]{43}$/);
    expect(a).not.toBe(b);
  });
  it("el hash del navegador coincide con el que calcula el servidor", async () => {
    const t = generaToken();
    expect(await hashTokenHex(t)).toBe(hashToken(t));
  });
});
