import { VALIDATION } from '../types';

const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function clampStr(value: string, maxLen: number): string {
  return value.length > maxLen ? value.slice(0, maxLen) : value;
}

/**
 * Generates a cryptographically random invite code matching BR-XXXX-XXXX-XXXX.
 * Excludes easily confused characters (0, O, 1, I).
 */
export function generateInviteCode(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (b) => INVITE_ALPHABET[b % INVITE_ALPHABET.length]).join('');
  return `BR-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

/**
 * Normalizes user-entered invite codes (trims whitespace, uppercases, accepts either
 * dashed or bare 12-char alphanumeric strings starting with optional BR).
 */
export function normalizeInviteCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (VALIDATION.INVITE_CODE_PATTERN.test(cleaned)) {
    return cleaned;
  }
  const alnum = cleaned.replace(/[^A-Z0-9]/g, '');
  const body = alnum.startsWith('BR') && alnum.length === 14 ? alnum.slice(2) : alnum;
  if (body.length === 12 && /^[A-Z0-9]{12}$/.test(body)) {
    return `BR-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}`;
  }
  return cleaned;
}

export function isValidInviteCode(code: string): boolean {
  return VALIDATION.INVITE_CODE_PATTERN.test(code);
}

export function buildInviteCodeUrl(code: string): string {
  return `${window.location.origin}/?invite=${encodeURIComponent(code)}`;
}

export function getTimestampMillis(value: unknown): number | null {
  if (!value) return null;
  if (
    typeof value === 'object' &&
    value !== null &&
    'toMillis' in value &&
    typeof (value as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (value instanceof Date) return value.getTime();
  return null;
}

export function isInviteExpired(expiresAt: unknown): boolean {
  const ms = getTimestampMillis(expiresAt);
  if (ms === null) return false;
  return ms <= Date.now();
}

export function formatTimestamp(value: unknown): string {
  if (!value) return 'Just now';
  try {
    if (
      typeof value === 'object' &&
      value !== null &&
      'toDate' in value &&
      typeof (value as { toDate: () => Date }).toDate === 'function'
    ) {
      const date = (value as { toDate: () => Date }).toDate();
      return date.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    if (value instanceof Date) {
      return value.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
  } catch {
    return 'Just now';
  }
  return 'Just now';
}

export function formatExpiryDate(value: unknown): string {
  if (!value) return '7 days from creation';
  try {
    const date =
      typeof value === 'object' &&
      value !== null &&
      'toDate' in value &&
      typeof (value as { toDate: () => Date }).toDate === 'function'
        ? (value as { toDate: () => Date }).toDate()
        : value instanceof Date
          ? value
          : null;
    if (!date) return '7 days from creation';
    return date.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '7 days from creation';
  }
}

export function formatRelativeDaysLeft(expiresAt: unknown): string {
  const ms = getTimestampMillis(expiresAt);
  if (ms === null) return 'Expires in 7 days';
  const diffMs = ms - Date.now();
  if (diffMs <= 0) return 'Expired';
  const hours = Math.ceil(diffMs / (1000 * 60 * 60));
  if (hours < 24) return `${hours}h left`;
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return `${days}d left`;
}
