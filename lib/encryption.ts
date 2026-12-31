import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

function getEncryptionKey(): Buffer {
  const key = process.env.CHANNEL_TOKEN_ENCRYPTION_KEY;
  if (!key) {
    throw new Error("CHANNEL_TOKEN_ENCRYPTION_KEY is not defined");
  }
  return createHash("sha256").update(key).digest();
}

export function encrypt(text: string | null | undefined) {
  if (!text) return null;
  const iv = randomBytes(12);
  const encryptionKey = getEncryptionKey();
  const cipher = createCipheriv("aes-256-gcm", encryptionKey, iv);

  const encrypted = Buffer.concat([
    cipher.update(text, "utf-8"),
    cipher.final(),
  ]);

  const tag = cipher.getAuthTag();
  return [
    iv.toString("base64url"),
    tag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

export function decrypt(encrypted: string | null | undefined) {
  if (!encrypted) return null;

  const [iv, tag, cipherText] = encrypted.split(".");
  if (!iv || !tag || !cipherText) return null;

  const encryptionKey = getEncryptionKey();
  const decipher = createDecipheriv(
    "aes-256-gcm",
    encryptionKey,
    Buffer.from(iv, "base64url")
  );
  decipher.setAuthTag(Buffer.from(tag, "base64url"));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(cipherText, "base64url")),
    decipher.final(),
  ]);
  return decrypted.toString("utf-8");
}