/**
 * Safe URL validation and Google Drive link normalization for remote video downloads.
 */

const BLOCKED_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
  "169.254.169.254",
  "metadata.google.internal",
]);

function isPrivateIpv4(hostname: string): boolean {
  const parts = hostname.split(".");
  if (parts.length !== 4 || parts.some((p) => !/^\d+$/.test(p))) return false;
  const [a, b] = parts.map(Number);
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

export function validateExternalMediaUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Video URL must be a valid http:// or https:// URL.");
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Video URL must start with https:// or http://.");
  }

  const host = parsed.hostname.toLowerCase();
  if (
    BLOCKED_HOSTS.has(host) ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    isPrivateIpv4(host)
  ) {
    throw new Error("Video URL must point to a public internet address.");
  }

  return parsed.toString();
}

/**
 * Converts standard Google Drive share URLs into direct download URLs.
 * Leaves other direct video URLs untouched.
 */
export function normalizeVideoDownloadUrl(url: string): string {
  const parsed = new URL(validateExternalMediaUrl(url) || url);
  const host = parsed.hostname.toLowerCase();

  if (host === "drive.google.com") {
    const fileMatch = parsed.pathname.match(/\/file\/d\/([^/]+)/);
    const id = fileMatch?.[1] || parsed.searchParams.get("id");
    if (id) {
      return `https://drive.google.com/uc?export=download&confirm=t&id=${encodeURIComponent(
        id
      )}`;
    }
  }

  return parsed.toString();
}
