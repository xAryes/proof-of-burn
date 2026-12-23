import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeAi, prettyModel, big } from '../lib/ai.js';
import { mergeAi } from '../components/readAi.js';

import { addCost, total } from '../lib/prices.mjs';
import { packDays, unpackDays } from '../lib/burn.mjs';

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
  assert.equal(big(55e9), '55B'); assert.equal(big(55.74e9), '55.7B'); assert.equal(big(163999), '164K'); assert.equal(big(999), '999');
});
test('the tokens of each day survive the round trip', () => {
  const day = Array.from({ length: 366 }, (_, i) => (i % 3 ? i * 1e6 : 0)), back = unpackDays(packDays(day), Math.max(...day));
  assert.equal(back[0], 0); assert.equal(back[365], 365e6); assert.ok(Math.abs(back[200] - day[200]) < 5e6);
  const d = decodeAi(mergeAi(null, { ...got('claude', 40), u: 12, l: 95, k: [1, 2, 3], ms: [['claude-opus-5-6', 9]], pk: 365e6, dt: packDays(day) }, 2026).raw, 2026);
  assert.equal(d.c.u, 12); assert.equal(d.c.l, 95); assert.deepEqual(d.c.k, [1, 2, 3]); assert.equal(d.c.dt.length, 366); assert.deepEqual(d.c.ms, [['claude-opus-5-6', 9]]); assert.equal(d.x.dt, '');
});
test('tokens at API prices', () => {
  const b = { usd: 0, blind: 0 }; addCost(b, 'claude-opus-5-5', [1e6, 1e6, 1e6, 1e6, 1e6]); assert.ok(Math.abs(b.usd - 37.2) < 1e-6);
  const g = { usd: 0, blind: 0 }; addCost(g, 'gpt-6.3-astra', [3e5, 0, 0, 0, 1e5]); assert.ok(Math.abs(g.usd - (4.8 + 6)) < 1e-6);
  const h = { usd: 0, blind: 0 }; addCost(h, 'claude-haiku-4-5-20251001', [1e6, 0, 0, 0, 0]); assert.ok(Math.abs(h.usd - 1) < 1e-6);
  addCost(h, 'some-new-model', [9e6, 0, 0, 0, 0]); assert.equal(total(h, 1e7), 0); addCost(h, 'constructor', [1, 0, 0, 0, 0]); assert.equal(h.blind, 9e6 + 1);
});
