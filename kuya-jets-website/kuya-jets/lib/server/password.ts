/**
 * Password hashing with scrypt (built into Node.js, no native add-ons).
 * Format: scrypt$N$r$p$salt$hash (salt and hash base64). Parameters are stored
 * with each hash so they can be raised later without breaking old passwords.
 */
import { randomBytes, scrypt as _scrypt, timingSafeEqual } from "node:crypto";

const N = 2 ** 15;
const R = 8;
const P = 1;
const KEYLEN = 64;

function scrypt(pw: string, salt: Buffer, n: number, r: number, p: number) {
  return new Promise<Buffer>((res, rej) =>
    _scrypt(pw.normalize("NFKC"), salt, KEYLEN, { N: n, r, p, maxmem: 256 * n * r }, (e, k) => (e ? rej(e) : res(k))),
  );
}

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const key = await scrypt(pw, salt, N, R, P);
  return ["scrypt", N, R, P, salt.toString("base64"), key.toString("base64")].join("$");
}

export async function verifyPassword(pw: string, stored: string) {
  const [alg, n, r, p, salt, hash] = stored.split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  const key = await scrypt(pw, Buffer.from(salt, "base64"), Number(n), Number(r), Number(p));
  return key.length === expected.length && timingSafeEqual(key, expected);
}

/** Compared against when the email doesn't exist, so login timing doesn't reveal which emails have accounts. */
export const DUMMY_HASH = ["scrypt", N, R, P, Buffer.alloc(16).toString("base64"), Buffer.alloc(64).toString("base64")].join("$");

export const PASSWORD_RULES = "At least 10 characters, with at least one letter and one number.";

export function passwordProblem(pw: string): string | null {
  if (pw.length < 10) return "Use at least 10 characters.";
  if (pw.length > 200) return "Use at most 200 characters.";
  if (!/[a-zA-Z]/.test(pw) || !/\d/.test(pw)) return "Use at least one letter and one number.";
  return null;
}
