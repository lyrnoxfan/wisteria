import test from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32, Rng, noise1 } from '../site/js/lib/util.js';
import { paletteAt, moonPhase } from '../site/js/env/clock.js';

test('mulberry32 and Rng are deterministic', () => {
  const a = mulberry32(7);
  const b = mulberry32(7);
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
  const r1 = new Rng(99), r2 = new Rng(99);
  assert.equal(r1.int(1, 100), r2.int(1, 100));
  assert.equal(r1.pick(['a', 'b', 'c']), r2.pick(['a', 'b', 'c']));
});

test('noise and palette remain bounded', () => {
  for (const x of [-100, -1.5, 0, 1.25, 100]) {
    assert.ok(noise1(x) >= -1.2 && noise1(x) <= 1.2);
  }
  for (const hour of [-3, 0, 5.5, 12, 19.5, 27]) {
    const p = paletteAt(hour);
    assert.ok(p.hour >= 0 && p.hour < 24);
    assert.ok(p.dark >= 0 && p.dark <= 1);
    assert.ok(p.life >= 0 && p.life <= 1);
  }
});

test('moon phase is normalized', () => {
  const phase = moonPhase(new Date('2026-12-21T00:00:00Z'));
  assert.ok(phase >= 0 && phase < 1);
});
