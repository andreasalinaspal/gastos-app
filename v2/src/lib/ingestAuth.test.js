import { describe, it, expect } from "vitest";
import { hashToken, resolverUsuario } from "./ingestAuth";

const req = (t) => ({ headers: t ? { authorization: "Bearer " + t } : {} });

// Cliente falso: tabla ingest_tokens con filas en memoria.
const fakeAdmin = (rows) => ({
  from: () => ({
    select: () => ({ eq: (_c, hash) => ({ limit: async () => ({ data: rows.filter(r => r.token_hash === hash), error: null }) }) }),
    update: () => ({ eq: async () => ({}) }),
  }),
});

describe("resolverUsuario", () => {
  const rows = [
    { id: "1", user_id: "ana", token_hash: hashToken("qori_ana") },
    { id: "2", user_id: "bea", token_hash: hashToken("qori_bea") },
  ];
  it("cada token resuelve a su dueña", async () => {
    expect(await resolverUsuario(req("qori_ana"), fakeAdmin(rows), {})).toBe("ana");
    expect(await resolverUsuario(req("qori_bea"), fakeAdmin(rows), {})).toBe("bea");
  });
  it("token desconocido o ausente → null", async () => {
    expect(await resolverUsuario(req("qori_otra"), fakeAdmin(rows), {})).toBe(null);
    expect(await resolverUsuario(req(), fakeAdmin(rows), {})).toBe(null);
  });
  it("el token único de siempre sigue valiendo", async () => {
    const env = { QORI_INGEST_TOKEN: "viejo", QORI_INGEST_USER_ID: "andrea" };
    expect(await resolverUsuario(req("viejo"), fakeAdmin([]), env)).toBe("andrea");
  });
  it("el token viejo no vale si falta el id de usuaria", async () => {
    expect(await resolverUsuario(req("viejo"), fakeAdmin([]), { QORI_INGEST_TOKEN: "viejo" })).toBe(null);
  });
  it("un error de la base se propaga, no se confunde con 'no autorizado'", async () => {
    const roto = { from: () => ({ select: () => ({ eq: () => ({ limit: async () => ({ data: null, error: new Error("caído") }) }) }) }) };
    await expect(resolverUsuario(req("x"), roto, {})).rejects.toThrow("caído");
  });
});
