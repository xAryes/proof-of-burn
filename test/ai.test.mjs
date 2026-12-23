import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeAi, prettyModel, big } from '../lib/ai.js';
import { mergeAi } from '../components/readAi.js';

const got = (tool, h) => ({ tool, h, s: 1, m: 2, t: 3e9, d: 1, mod: 'claude-opus-5-6', days: new Set([0, 200]), byHour: Array.from({ length: 24 }, (_, i) => (i === 13 ? 9 : 1)) });

test('a card link survives the round trip', () => {
  const d = decodeAi(mergeAi(null, got('claude', 40), 2026).raw, 2026);
  assert.equal(d.c.h, 40); assert.equal(d.c.t, 3e9); assert.equal(d.hr, 13); assert.deepEqual(d.days, [0, 200]);
});
test('reading a tool twice replaces it', () => {
  const once = mergeAi(null, got('claude', 40), 2026), twice = mergeAi(once, got('claude', 41), 2026);
  assert.deepEqual(twice.byHour, once.byHour); assert.equal(twice.c.h, 41);
});
test('bad links give no AI year', () => {
  for (const raw of [undefined, '', 'nonsense', 'x'.repeat(3000), Buffer.from('{"v":1,"y":2020}').toString('base64url')]) assert.equal(decodeAi(raw, 2026), null);
});
test('hostile values are cleaned', () => {
  const d = decodeAi(Buffer.from(JSON.stringify({ v: 1, y: 2026, c: { h: -5, t: 'x', mod: '<script>' }, hr: 99, bh: 'zz' })).toString('base64url'), 2026);
  assert.equal(d.c.h, 0); assert.equal(d.c.t, 0); assert.equal(d.c.mod, 'script'); assert.equal(d.hr, 23); assert.equal(d.bh, '');
});
test('names and numbers read well', () => {
  assert.equal(prettyModel('claude-opus-5-6'), 'Opus 5.6');
  assert.equal(prettyModel('claude-sonnet-4-20250514'), 'Sonnet 4');
  assert.equal(prettyModel('claude-haiku-4-5-20251001'), 'Haiku 4.5');
  assert.equal(big(55e9), '55.0B'); assert.equal(big(999), '999');
});
