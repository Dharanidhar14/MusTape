import crypto from "node:crypto";

const SHARE_ID_BYTES = 12; // 96 bits of entropy (16 base64url chars)
const MANAGEMENT_TOKEN_BYTES = 32; // 256 bits of entropy

export function generateShareId() {
  return crypto.randomBytes(SHARE_ID_BYTES).toString("base64url");
}

export function generateManagementToken() {
  return crypto.randomBytes(MANAGEMENT_TOKEN_BYTES).toString("base64url");
}

export function hashToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

export function safeEqualString(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function safeEqualHex(hexA, hexB) {
  if (typeof hexA !== "string" || typeof hexB !== "string" || hexA.length !== hexB.length) return false;
  if (!/^[0-9a-f]+$/i.test(hexA) || !/^[0-9a-f]+$/i.test(hexB)) return false;
  const bufA = Buffer.from(hexA, "hex");
  const bufB = Buffer.from(hexB, "hex");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function hashPasscode(passcode) {
  const normalized = String(passcode).trim();
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(normalized, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPasscode(passcode, storedHash) {
  if (typeof passcode !== "string" || typeof storedHash !== "string") return false;
  const [salt, expectedHex] = storedHash.split(":");
  if (!salt || !expectedHex) return false;
  const normalized = passcode.trim();
  if (!normalized) return false;
  const derivedHex = crypto.scryptSync(normalized, salt, 64).toString("hex");
  return safeEqualHex(derivedHex, expectedHex);
}

// Stateless HMAC grant bound to the current passcode hash — automatically invalidated
// whenever the sender changes or removes the passcode, with no extra env secrets needed.
export function createUnlockGrant(shareId, passcodeHash) {
  return crypto
    .createHmac("sha256", passcodeHash)
    .update(`mustape-unlock:v1:${shareId}`)
    .digest("base64url");
}

export function verifyUnlockGrant(shareId, passcodeHash, candidateGrant) {
  if (!passcodeHash || typeof candidateGrant !== "string" || !candidateGrant) return false;
  const expected = createUnlockGrant(shareId, passcodeHash);
  return safeEqualString(candidateGrant, expected);
}
