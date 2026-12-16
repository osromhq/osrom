/**
 * Authenticated encryption on top of an ML-KEM shared secret.
 *
 * ML-KEM only establishes a shared secret; it does not encrypt messages. Here the 32-byte
 * shared secret is passed through HKDF-SHA-256 (with SHA-256 of the KEM ciphertext bound into `info`)
 * to derive an AES-256-GCM key, using the browser's WebCrypto implementation.
 */
const INFO_PREFIX = new TextEncoder().encode("OSROM v1 ML-KEM→AES-256-GCM");

function concat(a: Uint8Array, b: Uint8Array): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

function buf(u: Uint8Array): Uint8Array<ArrayBuffer> {
  return new Uint8Array(u);
}

export async function deriveSessionKey(sharedSecret: Uint8Array, kemCipherText: Uint8Array): Promise<CryptoKey> {
  const ikm = await crypto.subtle.importKey("raw", buf(sharedSecret), "HKDF", false, ["deriveKey"]);
  const ctHash = new Uint8Array(await crypto.subtle.digest("SHA-256", buf(kemCipherText)));
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info: concat(INFO_PREFIX, ctHash) },
    ikm,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function sealMessage(key: CryptoKey, plaintext: Uint8Array) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, buf(plaintext)));
  return { iv, ciphertext: ct };
}

/** Throws if the tag does not verify (wrong key, tampered ciphertext or IV). */
export async function openMessage(key: CryptoKey, iv: Uint8Array, ciphertext: Uint8Array) {
  return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf(iv) }, key, buf(ciphertext)));
}
