import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatAssetFailureWarning,
  isLovableAssetUrl,
  resetAssetWarningCache,
  warnAssetLoadFailure,
} from './assetLoadMonitor';

test('isLovableAssetUrl detects relative /__l5e/assets-v1/ paths and Lovable domains', () => {
  assert.equal(
    isLovableAssetUrl('/__l5e/assets-v1/abc/hero_speed_backdrop.jpg'),
    true,
  );
  assert.equal(
    isLovableAssetUrl('https://my-app.lovable.app/__l5e/assets-v1/abc/track.mp3'),
    true,
  );
  assert.equal(isLovableAssetUrl('https://cdn.lovable.dev/file.jpg'), true);
  assert.equal(isLovableAssetUrl('/assets/processed/logo.png'), false);
  assert.equal(isLovableAssetUrl('https://example.com/file.mp3'), false);
});

test('formatAssetFailureWarning includes the exact URL and failure context', () => {
  const rel = '/__l5e/assets-v1/24eb6278/hero_speed_backdrop_1798372678021.jpg';
  const msg = formatAssetFailureWarning(rel, 'image', 'CORS/403');
  assert.ok(msg.includes(rel));
  assert.ok(msg.includes('image'));
  assert.ok(msg.includes('CORS/403'));
  assert.ok(msg.includes('no https:// host'));

  const abs = 'https://demo.lovable.app/__l5e/assets-v1/id/track.mp3';
  const absMsg = formatAssetFailureWarning(abs, 'audio');
  assert.ok(absMsg.includes(abs));
  assert.ok(absMsg.includes('CORS or 403'));
});

test('warnAssetLoadFailure deduplicates repeated warnings per URL', () => {
  resetAssetWarningCache();
  const captured: string[] = [];
  const originalWarn = console.warn;
  console.warn = (...args: unknown[]) => {
    captured.push(args.map(String).join(' '));
  };
  try {
    const url = '/__l5e/assets-v1/test/song.mp3';
    assert.equal(warnAssetLoadFailure(url, 'audio'), true);
    assert.equal(warnAssetLoadFailure(url, 'audio'), false);
    assert.equal(warnAssetLoadFailure('/assets/processed/logo.png', 'image'), false);
    assert.equal(captured.length, 1);
    assert.ok(captured[0]!.includes(url));
  } finally {
    console.warn = originalWarn;
    resetAssetWarningCache();
  }
});
