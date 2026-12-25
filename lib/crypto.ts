import crypto from "crypto";

const keyBase64 = process.env.POSTCARD_ENCRYPTION_KEY || "";
const KEY = Buffer.from(keyBase64, "base64");

if (KEY.length !== 32) {
  throw new Error(
    "POSTCARD_ENCRYPTION_KEY must be a 32-byte key encoded in base64"
  );
}

export function encryptField(plaintext: string) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", KEY, iv);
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

  const decipher = crypto.createDecipheriv("aes-256-gcm", KEY, ivBuf);
  decipher.setAuthTag(tagBuf);

  const decrypted = Buffer.concat([
    decipher.update(encryptedBuf),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}
