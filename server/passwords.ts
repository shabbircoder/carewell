import crypto from 'node:crypto';

export function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const resolvedSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, resolvedSalt, 64).toString('hex');
  return { salt: resolvedSalt, hash };
}

export function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(String(storedHash), 'hex');
  return derived.length === stored.length && crypto.timingSafeEqual(derived, stored);
}

const COMMON = new Set([
  'password', 'password1', 'password123', 'passw0rd', 'qwerty', 'qwerty123', 'abc123',
  'abcdef', 'abcd1234', 'admin123', 'welcome', 'welcome123', 'iloveyou', 'india123',
  'medical', 'medical123', 'pharmacy', 'carewell', 'carewell123',
]);

/** Applies to new passwords only; existing accounts can still sign in. */
export function weakPasswordReason(password: string, email: string): string | null {
  if (password.length < 6 || password.length > 128) {
    return 'Password must be between 6 and 128 characters.';
  }
  const lower = password.toLowerCase();
  if (
    COMMON.has(lower) ||
    /^(.)\1+$/.test(password) ||
    /^\d+$/.test(password) ||
    lower === email ||
    lower === email.split('@')[0]
  ) {
    return 'This password is too easy to guess. Mix letters, numbers and symbols.';
  }
  return null;
}
