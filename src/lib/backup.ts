import { TABLES, type Data, type Row } from "./types";

const MAX_BYTES = 10 * 1024 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const bad = (why: string) => new Error(`Backup non valido: ${why}. Nessun dato è stato modificato.`);
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Controlla tutto il file prima di unire anche una sola riga. */
export function parseBackup(json: string): Partial<Data> {
  if (json.length > MAX_BYTES) throw bad("file troppo grande");
  let file: unknown;
  try { file = JSON.parse(json); } catch { throw bad("non è un file JSON"); }
  if (!isObject(file) || file.app !== "personal-os-2027" || !isObject(file.data)) throw bad("non è un backup di Personal OS");
  const out: Partial<Data> = {};
  for (const table of TABLES) {
    const rows = file.data[table];
    if (rows === undefined) continue;
    if (!Array.isArray(rows)) throw bad(`«${table}» non è un elenco`);
    out[table] = rows.map((r): Row => {
      if (!isObject(r) || typeof r.id !== "string" || !UUID.test(r.id)) throw bad(`riga senza id in «${table}»`);
      if (Object.entries(r).some(([k, v]) => !/^[a-z0-9_]+$/.test(k) || (v !== null && !["string", "number", "boolean"].includes(typeof v))))
        throw bad(`campo non ammesso in «${table}»`);
      return r as Row;
    });
  }
  return out;
}

const ITERATIONS = 310_000;
const b64 = (u: Uint8Array) => btoa(Array.from(u, (c) => String.fromCharCode(c)).join(""));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function keyFrom(pass: string, salt: Uint8Array<ArrayBuffer>) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: ITERATIONS, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
export const isEncrypted = (json: string) => {
  try { return (JSON.parse(json) as { encrypted?: boolean }).encrypted === true; } catch { return false; }
};
export async function encrypt(json: string, pass: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await keyFrom(pass, salt), new TextEncoder().encode(json));
  return JSON.stringify({ app: "personal-os-2027", encrypted: true, salt: b64(salt), iv: b64(iv), data: b64(new Uint8Array(data)) });
}
export async function decrypt(json: string, pass: string) {
  try {
    const f = JSON.parse(json) as { salt: string; iv: string; data: string };
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(f.iv) }, await keyFrom(pass, unb64(f.salt)), unb64(f.data));
    return new TextDecoder().decode(plain);
  } catch { throw bad("passphrase errata o file danneggiato"); }
}
