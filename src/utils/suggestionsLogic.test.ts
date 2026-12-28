import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COOLDOWN_MS,
  DISPLAY_NAME_MAX,
  MESSAGE_MAX,
  classifySupabaseError,
  containsUrl,
  findLatestClientPostTimestamp,
  formatCooldown,
  formatRelativeTime,
  getCooldownRemainingMs,
  getOrCreateClientId,
  validateSuggestionInput,
} from './suggestionsLogic';

test('containsUrl blocks http, https, www, bare domains, markdown, obfuscated links, and IPs', () => {
  assert.equal(containsUrl('check https://evil.com now'), true);
  assert.equal(containsUrl('http://example.org/test'), true);
  assert.equal(containsUrl('visit www.spam-site.net'), true);
  assert.equal(containsUrl('join discord.gg/soundbreak'), true);
  assert.equal(containsUrl('short bit.ly/12345'), true);
  assert.equal(containsUrl('click [here](https://foo.com)'), true);
  assert.equal(containsUrl('my site dot com foo [dot] com'), true);
  assert.equal(containsUrl('connect to 192.168.0.1:8080'), true);
  assert.equal(containsUrl('javascript:alert(1)'), true);
});

test('containsUrl allows normal Sonic feedback prose and ellipses', () => {
  assert.equal(containsUrl("Something Has Taken the Death Egg.."), false);
  assert.equal(containsUrl('Wait... can we play as Tails next?'), false);
  assert.equal(containsUrl('Add a 2.5D bonus stage with Dr. Robotnik!'), false);
  assert.equal(containsUrl('Version 1.2 feels super fast and snappy.'), false);
  assert.equal(containsUrl('Shadow chaos control feels amazing'), false);
});

test('validateSuggestionInput enforces required fields, lengths, and URL blocking', () => {
  assert.equal(validateSuggestionInput('   ', 'hello').ok, false);
  assert.equal(validateSuggestionInput('SonicFan', '   ').ok, false);
  assert.equal(
    validateSuggestionInput('A'.repeat(DISPLAY_NAME_MAX + 1), 'Great game').ok,
    false,
  );
  assert.equal(
    validateSuggestionInput('SonicFan', 'B'.repeat(MESSAGE_MAX + 1)).ok,
    false,
  );
  assert.equal(validateSuggestionInput('spam.com', 'Great game').ok, false);
  assert.equal(validateSuggestionInput('SonicFan', 'Watch https://bad.link').ok, false);

  const valid = validateSuggestionInput('  ShadowMain  ', '  Add a boss rush mode!  ');
  assert.equal(valid.ok, true);
  assert.equal(valid.displayName, 'ShadowMain');
  assert.equal(valid.message, 'Add a boss rush mode!');
  assert.equal(valid.error, null);
});

test('cooldown math and formatting match 1-hour anti-raid window', () => {
  const now = 1_700_000_000_000;
  assert.equal(getCooldownRemainingMs(null, now), 0);
  assert.equal(getCooldownRemainingMs(now - COOLDOWN_MS, now), 0);
  assert.equal(getCooldownRemainingMs(now - COOLDOWN_MS - 5000, now), 0);

  const remaining = getCooldownRemainingMs(now - 10 * 60 * 1000, now);
  assert.equal(remaining, 50 * 60 * 1000);
  assert.equal(formatCooldown(remaining), '50:00');
  assert.equal(formatCooldown(COOLDOWN_MS), '01:00:00');
  assert.equal(formatCooldown(59_200), '01:00');
  assert.equal(formatCooldown(0), '00:00');

  // Future clock skew clamps safely
  assert.equal(getCooldownRemainingMs(now + 99_999, now), COOLDOWN_MS);
});

test('getOrCreateClientId persists and reuses client_id in storage', () => {
  const map = new Map<string, string>();
  const storage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
  const id1 = getOrCreateClientId(storage);
  const id2 = getOrCreateClientId(storage);
  assert.equal(id1, id2);
  assert.ok(id1.length >= 8);
});

test('findLatestClientPostTimestamp picks newest timestamp for matching client_id', () => {
  const ts = findLatestClientPostTimestamp(
    [
      { client_id: 'other', created_at: '2026-12-28T12:00:00Z' },
      { client_id: 'me', created_at: '2026-12-28T10:00:00Z' },
      { client_id: 'me', created_at: '2026-12-28T11:30:00Z' },
    ],
    'me',
  );
  assert.equal(ts, Date.parse('2026-12-28T11:30:00Z'));
  assert.equal(findLatestClientPostTimestamp([], 'me'), null);
});

test('classifySupabaseError displays exact error.code and error.message for all Supabase error types', () => {
  const rls = classifySupabaseError({
    code: '42501',
    message: 'new row violates row-level security policy for table "suggestions"',
  });
  assert.equal(rls.kind, 'policy');
  assert.equal(
    rls.message,
    '[42501] new row violates row-level security policy for table "suggestions"',
  );

  const cooldown = classifySupabaseError({
    status: 429,
    message: 'Rate limit exceeded',
  });
  assert.equal(cooldown.kind, 'cooldown');
  assert.equal(cooldown.message, '[HTTP 429] Rate limit exceeded');

  const constraint = classifySupabaseError({
    code: '23514',
    message: 'violates check constraint',
  });
  assert.equal(constraint.kind, 'validation');
  assert.equal(constraint.message, '[23514] violates check constraint');

  const net = classifySupabaseError({
    message: 'TypeError: Failed to fetch',
  });
  assert.equal(net.kind, 'network');
  assert.equal(net.message, 'TypeError: Failed to fetch');
});

test('formatRelativeTime formats readable intervals', () => {
  const now = 1_700_000_000_000;
  assert.equal(formatRelativeTime(new Date(now - 10_000).toISOString(), now), 'Just now');
  assert.equal(formatRelativeTime(new Date(now - 5 * 60_000).toISOString(), now), '5m ago');
  assert.equal(formatRelativeTime(new Date(now - 3 * 3_600_000).toISOString(), now), '3h ago');
  assert.equal(formatRelativeTime(new Date(now - 2 * 86_400_000).toISOString(), now), '2d ago');
});
