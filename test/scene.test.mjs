import test from 'node:test';
import assert from 'node:assert/strict';
import { S, layout, renderScale } from '../site/js/view/stage.js';
import { initRacemes, layers, layoutRacemes, updateRacemes } from '../site/js/view/racemes.js';
import { spawnPetal, kick, drawAirPetals, drawGroundPetals, resetPetals, updatePetals } from '../site/js/view/petals.js';
import { initWalkers, layoutWalkers, spawnWalker, updateWalkers, drawWalkers } from '../site/js/view/walkers.js';
import { setRuntimeSeed } from '../site/js/lib/util.js';
import { Wind } from '../site/js/env/wind.js';
import { A, audioOn, setAudioActive, setMuted, unlockAudio } from '../site/js/audio/engine.js';

// 测试布局、物理和绘图坐标，离屏贴图无需真的栅格化。
const image = { width: 80, height: 240 };
globalThis.document = { createElement: () => ({ getContext: () => ({ drawImage() {} }) }) };
globalThis.window = { innerWidth: 390, innerHeight: 844, devicePixelRatio: 3 };
S.cv = { style: {} };
S.revealDur = 2.8;
layout();

test('retina phones retain 2x detail and desktop canvas respects pixel budget', () => {
  assert.equal(S.cv.width, 780);
  assert.equal(S.cv.height, 1688);
  assert.equal(layout(), false);
  for (const [w, h] of [[3840, 2160], [5120, 2880], [12000, 200]]) {
    const scale = renderScale(w, h, 2, 1);
    assert.ok(w * h * scale ** 2 <= 4_000_001);
    assert.ok(w * scale <= 8192);
    assert.equal(renderScale(w, h, 2, 0.7), scale * 0.7);
  }
});

test('static flowers open without simulation, survive a resolution change and tolerate partial loss', () => {
  const cultivar = { weights: [0.5, 0.3, 0.2], glow: [128, 128, 255] };
  S.revealT0 = -Infinity;
  initRacemes([null, image, null], cultivar);
  layoutRacemes(7);
  const flowers = layers.flat();
  assert.ok(flowers.length > 0);
  assert.ok(flowers.every(r => r.grow === 1 && r.fade === 1 && r.sp === 0));
  updateRacemes(1 / 60, new Wind(), new Map());
  layoutRacemes(7, false);
  assert.equal(layers.flat()[0], flowers[0]);
  initRacemes([null, null, null], cultivar);
  layoutRacemes(7);
  assert.equal(layers.flat().length, 0);
});

test('kicked petals retain finite transforms and ground accumulation is bounded', () => {
  setRuntimeSeed(7);
  resetPetals();
  const wind = new Wind();
  const dt = 1 / 60;
  const transforms = [];
  const ctx = { setTransform(...matrix) { transforms.push(matrix); }, drawImage() {} };
  for (let batch = 0; batch < 4; batch++) {
    for (let i = 0; i < 90; i++) spawnPetal(150, S.H);
    updatePetals(dt, wind, false);
  }
  drawGroundPetals(ctx, { dark: 0 });
  assert.equal(transforms.length, 260);
  transforms.length = 0;
  kick(150, 10);
  updatePetals(dt, wind, false);
  drawAirPetals(ctx, { dark: 0 });
  assert.ok(transforms.length > 0);
  assert.ok(transforms.flat().every(Number.isFinite));
  resetPetals();
});

test('walking pose and shadow share one device scale and a resolution change preserves the walker', () => {
  assert.equal(spawnWalker(), false);
  initWalkers(image, image);
  layoutWalkers();
  assert.equal(spawnWalker(), true);
  updateWalkers(0.1);
  layoutWalkers(false);
  assert.equal(spawnWalker(), false);
  const transforms = [];
  drawWalkers({
    setTransform(...matrix) { transforms.push(matrix); },
    beginPath() {}, ellipse() {}, fill() {}, rotate() {}, scale() {}, drawImage() {},
  }, { shadow: 1 });
  const [shadow, upper, lower] = transforms;
  assert.equal(upper[3], shadow[3]);
  assert.equal(lower[3], S.dpr);
  assert.deepEqual(upper.slice(4), lower.slice(4));
  assert.ok(upper[5] < S.groundY * S.dpr);
});

test('expired gusts are removed in place without dropping active gusts', () => {
  const wind = new Wind();
  wind.next = Infinity;
  const active = { t0: 19, c: 200, dur: 4, fall: 2, dir: 1, s: 0.5, rise: 1, seed: 0 };
  const expired = { ...active, t0: 0 };
  const gusts = wind.gusts;
  gusts.push(expired, active, expired);
  wind.update(1 / 60, 20, 400);
  assert.equal(wind.gusts, gusts);
  assert.deepEqual(gusts, [active]);
  assert.ok(Number.isFinite(wind.level));
});

test('muting defers initialization and visibility changes respect a user mute', () => {
  let creations = 0;
  window.AudioContext = class { constructor() { creations++; throw new Error('not available'); } };
  setMuted(true);
  unlockAudio();
  assert.equal(creations, 0);
  const calls = [];
  A.ready = true;
  A.ac = {
    state: 'running',
    async suspend() { calls.push('suspend'); },
    async resume() { calls.push('resume'); },
  };
  setAudioActive(false);
  setAudioActive(true);
  assert.equal(audioOn(), false);
  assert.ok(!calls.includes('resume'));
  setMuted(false);
  assert.equal(calls.at(-1), 'resume');
  assert.equal(audioOn(), true);
  setAudioActive(false);
  assert.equal(calls.at(-1), 'suspend');
  assert.equal(audioOn(), false);
  A.ac = null;
  A.ready = false;
  setAudioActive(true);
  delete window.AudioContext;
});
