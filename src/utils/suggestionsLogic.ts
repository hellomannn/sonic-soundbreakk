export const DISPLAY_NAME_MAX = 25;
export const MESSAGE_MAX = 300;
export const COOLDOWN_MS = 60 * 60 * 1000; // 1 hour

export const CLIENT_ID_STORAGE_KEY = 'soundbreak_suggestions_client_id';
export const COOLDOWN_STORAGE_KEY = 'soundbreak_suggestions_last_posted_at';

const PROTOCOL_OR_WWW_PATTERN = /\b(?:https?|ftp):\/\/\S+|\bwww\.[a-z0-9-]+(?:\.[a-z0-9-]+)+/i;
const SCHEME_PATTERN = /\b(?:javascript|data|mailto|vbscript):/i;
const MARKDOWN_LINK_PATTERN = /\[[^\]]+\]\([^)]+\)/;
const OBFUSCATED_DOT_PATTERN =
  /\b[a-z0-9-]{2,}\s*(?:\[\s*dot\s*\]|\(\s*dot\s*\)|\{\s*dot\s*\})\s*[a-z]{2,}\b/i;
const BARE_DOMAIN_PATTERN =
  /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|net|org|io|gg|co|me|tv|ly|xyz|app|dev|link|info|biz|ru|cn|uk|us|ca|de|fr|jp|br|au|in|be|to|cc|sh|ai|site|online|club|shop|store|top|live|fun|page|pro|tech|space|wiki|edu|gov)(?:\/[^\s]*)?\b/i;
const IPV4_PATTERN =
  /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?::\d{2,5})?\b/;

export function containsUrl(input: string): boolean {
  if (!input) return false;
  return (
    PROTOCOL_OR_WWW_PATTERN.test(input) ||
    SCHEME_PATTERN.test(input) ||
    MARKDOWN_LINK_PATTERN.test(input) ||
    OBFUSCATED_DOT_PATTERN.test(input) ||
    BARE_DOMAIN_PATTERN.test(input) ||
    IPV4_PATTERN.test(input)
  );
}

export interface ValidationResult {
  ok: boolean;
  displayName: string;
  message: string;
  error: string | null;
}

export function validateSuggestionInput(
  rawDisplayName: string,
  rawMessage: string,
): ValidationResult {
  const displayName = rawDisplayName.trim();
  const message = rawMessage.trim();

  if (!displayName) {
    return {
      ok: false,
      displayName,
      message,
      error: 'Please enter a display name.',
    };
  }

  if (displayName.length > DISPLAY_NAME_MAX) {
    return {
      ok: false,
      displayName,
      message,
      error: `Display name must be ${DISPLAY_NAME_MAX} characters or fewer.`,
    };
  }

  if (containsUrl(displayName)) {
    return {
      ok: false,
      displayName,
      message,
      error: 'Links and URLs are not allowed in display names.',
    };
  }

  if (!message) {
    return {
      ok: false,
      displayName,
      message,
      error: 'Please enter a suggestion before posting.',
    };
  }

  if (message.length > MESSAGE_MAX) {
    return {
      ok: false,
      displayName,
      message,
      error: `Suggestion must be ${MESSAGE_MAX} characters or fewer.`,
    };
  }

  if (containsUrl(message)) {
    return {
      ok: false,
      displayName,
      message,
      error: 'Links and URLs are not allowed in suggestions. Please remove any web addresses and try again.',
    };
  }

  return {
    ok: true,
    displayName,
    message,
    error: null,
  };
}

export function generateClientId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  const randomPart = () =>
    Math.floor((1 + Math.random()) * 0x10000)
      .toString(16)
      .substring(1);
  return `${randomPart()}${randomPart()}-${randomPart()}-4${randomPart().slice(1)}-${randomPart()}-${randomPart()}${randomPart()}${randomPart()}`;
}

export function getOrCreateClientId(storage: Pick<Storage, 'getItem' | 'setItem'> | null): string {
  if (!storage) return generateClientId();
  try {
    const existing = storage.getItem(CLIENT_ID_STORAGE_KEY)?.trim();
    if (existing && existing.length >= 8 && existing.length <= 128) {
      return existing;
    }
    const created = generateClientId();
    storage.setItem(CLIENT_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return generateClientId();
  }
}

export function getCooldownRemainingMs(
  lastPostedAtMs: number | null,
  nowMs: number = Date.now(),
  cooldownMs: number = COOLDOWN_MS,
): number {
  if (!lastPostedAtMs || !Number.isFinite(lastPostedAtMs) || lastPostedAtMs <= 0) {
    return 0;
  }
  const elapsed = nowMs - lastPostedAtMs;
  if (elapsed < 0) {
    // Guard against future clock skew by capping at cooldownMs
    return cooldownMs;
  }
  return Math.max(0, cooldownMs - elapsed);
}

export function formatCooldown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

export function findLatestClientPostTimestamp(
  rows: ReadonlyArray<{ client_id?: string | null; created_at?: string | null }>,
  clientId: string,
): number | null {
  if (!clientId) return null;
  let latest: number | null = null;
  for (const row of rows) {
    if (row.client_id !== clientId || !row.created_at) continue;
    const parsed = Date.parse(row.created_at);
    if (Number.isFinite(parsed) && (latest === null || parsed > latest)) {
      latest = parsed;
    }
  }
  return latest;
}

export function formatRelativeTime(isoString?: string | null, nowMs: number = Date.now()): string {
  if (!isoString) return 'Just now';
  const ts = Date.parse(isoString);
  if (!Number.isFinite(ts)) return 'Recently';
  const diffSec = Math.floor((nowMs - ts) / 1000);
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  try {
    return new Date(ts).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Earlier';
  }
}

export interface ClassifiedDbError {
  kind: 'cooldown' | 'policy' | 'validation' | 'network' | 'unknown';
  message: string;
}

export function classifySupabaseError(error: unknown): ClassifiedDbError {
  const errObj =
    typeof error === 'object' && error !== null
      ? (error as {
          code?: string;
          message?: string;
          details?: string;
          hint?: string;
          status?: number;
        })
      : {};

  const code = String(errObj.code ?? '').trim();
  const codeUpper = code.toUpperCase();
  const status = typeof errObj.status === 'number' ? errObj.status : 0;
  const errMessage = String(errObj.message ?? '').trim();
  const raw = [errMessage, errObj.details, errObj.hint]
    .filter(Boolean)
    .join(' ')
    .trim();
  const lower = raw.toLowerCase();

  const formatExact = (fallback: string): string => {
    const msg = errMessage || (typeof error === 'string' ? error.trim() : '') || fallback;
    const codeLabel = code || (status > 0 ? `HTTP ${status}` : '');
    return codeLabel ? `[${codeLabel}] ${msg}` : msg;
  };

  if (
    status === 429 ||
    codeUpper === '23505' ||
    lower.includes('cooldown') ||
    lower.includes('rate limit') ||
    lower.includes('too many') ||
    lower.includes('wait') ||
    lower.includes('1 hour') ||
    lower.includes('one hour')
  ) {
    return {
      kind: 'cooldown',
      message: formatExact(
        'Anti-raid cooldown active: please wait until your 1-hour cooldown expires.',
      ),
    };
  }

  if (
    codeUpper === '42501' ||
    lower.includes('row-level security') ||
    lower.includes('violates row-level') ||
    lower.includes('policy') ||
    lower.includes('permission denied')
  ) {
    return {
      kind: 'policy',
      message: formatExact('Post rejected by database security policy.'),
    };
  }

  if (codeUpper === '23514' || codeUpper === '22001' || lower.includes('check constraint')) {
    return {
      kind: 'validation',
      message: formatExact('Suggestion rejected by database validation rule.'),
    };
  }

  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('load failed') ||
    lower.includes('unexpected token') ||
    lower.includes('not valid json') ||
    lower.includes('invalid api key') ||
    status === 404
  ) {
    return {
      kind: 'network',
      message: formatExact('Could not reach the suggestions database.'),
    };
  }

  return {
    kind: 'unknown',
    message: formatExact('Unable to complete request.'),
  };
}
