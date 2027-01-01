/* AES-256-GCM helpers for the private 2027 goals files.
   Browser and Node 18+ share this module. The passphrase is never stored. */

export var GOALS_ENVELOPE_VERSION = 1;
export var GOALS_KDF = "PBKDF2-SHA256";
export var GOALS_ITERATIONS = 600000;
export var GOALS_SALT_BYTES = 16;
export var GOALS_IV_BYTES = 12;
export var GOALS_KEY_BITS = 256;

function webCrypto() {
  if (typeof globalThis !== "undefined" && globalThis.crypto && globalThis.crypto.subtle) {
    return globalThis.crypto;
  }
  throw new Error("WebCrypto is required");
}

export function bytesToBase64(bytes) {
  var buf = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (typeof Buffer !== "undefined") return Buffer.from(buf).toString("base64");
  var text = "";
  for (var i = 0; i < buf.length; i++) text += String.fromCharCode(buf[i]);
  return btoa(text);
}

export function base64ToBytes(text) {
  var raw = String(text || "");
  if (typeof Buffer !== "undefined") return new Uint8Array(Buffer.from(raw, "base64"));
  var bin = atob(raw);
  var out = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function randomBytes(length) {
  var out = new Uint8Array(length);
  webCrypto().getRandomValues(out);
  return out;
}

export function parseEnvelope(raw) {
  var obj = typeof raw === "string" ? JSON.parse(raw) : raw;
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) throw new Error("bad envelope");
  if (obj.v !== GOALS_ENVELOPE_VERSION) throw new Error("bad envelope version");
  if (obj.kdf !== GOALS_KDF) throw new Error("bad kdf");
  var iter = Number(obj.iter);
  if (!Number.isFinite(iter) || iter < GOALS_ITERATIONS) throw new Error("weak kdf");
  if (!obj.salt || !obj.iv || !obj.ct) throw new Error("bad envelope");
  /* Extra outer fields such as digest are ignored. */
  return {
    v: GOALS_ENVELOPE_VERSION,
    kdf: GOALS_KDF,
    iter: iter,
    salt: String(obj.salt),
    iv: String(obj.iv),
    ct: String(obj.ct)
  };
}

export async function deriveKeyBits(passphrase, saltBytes, iterations) {
  var iter = Number(iterations);
  if (!Number.isFinite(iter) || iter < GOALS_ITERATIONS) throw new Error("weak kdf");
  var cryptoObj = webCrypto();
  var material = await cryptoObj.subtle.importKey(
    "raw",
    new TextEncoder().encode(String(passphrase || "")),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  var bits = await cryptoObj.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: saltBytes,
      iterations: iter
    },
    material,
    GOALS_KEY_BITS
  );
  return new Uint8Array(bits);
}

export async function importAesKey(bits, extractable) {
  return webCrypto().subtle.importKey(
    "raw",
    bits,
    { name: "AES-GCM" },
    extractable === true,
    ["encrypt", "decrypt"]
  );
}

export async function keyFromPassphrase(passphrase, envelope) {
  var parsed = parseEnvelope(envelope);
  var bits = await deriveKeyBits(passphrase, base64ToBytes(parsed.salt), parsed.iter);
  return importAesKey(bits, false);
}

export async function encryptJson(passphrase, value, saltBytes) {
  var salt = saltBytes ? (saltBytes instanceof Uint8Array ? saltBytes : base64ToBytes(saltBytes)) : randomBytes(GOALS_SALT_BYTES);
  var iv = randomBytes(GOALS_IV_BYTES);
  var bits = await deriveKeyBits(passphrase, salt, GOALS_ITERATIONS);
  var key = await importAesKey(bits, false);
  var plain = new TextEncoder().encode(JSON.stringify(value));
  var cipher = await webCrypto().subtle.encrypt({ name: "AES-GCM", iv: iv }, key, plain);
  return {
    v: GOALS_ENVELOPE_VERSION,
    kdf: GOALS_KDF,
    iter: GOALS_ITERATIONS,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(cipher))
  };
}

export async function decryptEnvelope(envelope, key) {
  var parsed = parseEnvelope(envelope);
  var plain = await webCrypto().subtle.decrypt(
    { name: "AES-GCM", iv: base64ToBytes(parsed.iv) },
    key,
    base64ToBytes(parsed.ct)
  );
  return JSON.parse(new TextDecoder().decode(plain));
}

export async function encryptWithKey(key, value) {
  var iv = randomBytes(GOALS_IV_BYTES);
  var plain = new TextEncoder().encode(JSON.stringify(value));
  var cipher = await webCrypto().subtle.encrypt({ name: "AES-GCM", iv: iv }, key, plain);
  return {
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(cipher))
  };
}

export async function decryptWithKey(blob, key) {
  if (!blob || !blob.iv || !blob.ct) throw new Error("bad blob");
  var plain = await webCrypto().subtle.decrypt(
    { name: "AES-GCM", iv: base64ToBytes(blob.iv) },
    key,
    base64ToBytes(blob.ct)
  );
  return JSON.parse(new TextDecoder().decode(plain));
}
