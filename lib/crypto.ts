import crypto from "crypto";

// Read when first used rather than at import, so `next build` works without secrets.
let key: Buffer | null = null;

function getKey(): Buffer {
  if (key) return key;
  const decoded = Buffer.from(process.env.POSTCARD_ENCRYPTION_KEY || "", "base64");
  if (decoded.length !== 32) {
    throw new Error("POSTCARD_ENCRYPTION_KEY must be a 32-byte key encoded in base64");
  }
  key = decoded;
  return key;
}

export function encryptField(plaintext: string) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return {
    ciphertext: encrypted.toString("base64"),
    iv: iv.toString("base64"),
    authTag: authTag.toString("base64"),
  };
}

export function decryptField(ciphertext: string, iv: string, authTag: string) {
  const ivBuf = Buffer.from(iv, "base64");
  const tagBuf = Buffer.from(authTag, "base64");
  const encryptedBuf = Buffer.from(ciphertext, "base64");

  const decipher = crypto.createDecipheriv("aes-256-gcm", getKey(), ivBuf);
  decipher.setAuthTag(tagBuf);

  const decrypted = Buffer.concat([
    decipher.update(encryptedBuf),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}
