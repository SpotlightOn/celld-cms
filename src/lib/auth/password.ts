/**
 * Password hashing that runs on every target.
 *
 * Better Auth hashes passwords with scrypt from `node:crypto`. Cloudflare
 * Workers has scrypt, but celld's `node:crypto` does not implement it and
 * throws. PBKDF2 through Web Crypto is native on both, so the app ships its
 * own hash and hands it to Better Auth through `emailAndPassword.password`.
 */

const hashName = "pbkdf2-sha256";
const hashFunction = "SHA-256";
/** Rounds for PBKDF2-HMAC-SHA256; the OWASP recommendation. */
const rounds = 600_000;
const keyBytes = 32;
const saltBytes = 16;

const encoder = new TextEncoder();

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password.normalize("NFKC")),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: hashFunction, salt, iterations },
    key,
    keyBytes * 8,
  );
  return new Uint8Array(bits);
}

/** Compares two byte strings without an early exit. */
function equalBytes(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) {
    return false;
  }
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= (left[index] ?? 0) ^ (right[index] ?? 0);
  }
  return difference === 0;
}

/** Hashes a password into `pbkdf2-sha256$rounds$salt$hash`. */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(saltBytes));
  const key = await derive(password, salt, rounds);
  return `${hashName}$${rounds}$${toHex(salt)}$${toHex(key)}`;
}

/** Checks a password against a hash written by `hashPassword`. */
export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  const [name, iterations, salt, key] = hash.split("$");
  if (name !== hashName || !iterations || !salt || !key) {
    return false;
  }
  const rounds = Number.parseInt(iterations, 10);
  if (!Number.isSafeInteger(rounds) || rounds <= 0) {
    return false;
  }
  const derived = await derive(password, fromHex(salt), rounds);
  return equalBytes(derived, fromHex(key));
}
