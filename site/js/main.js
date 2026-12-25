// 藤 v4 · 主入口
import { S, QUALITY_LEVELS, initStage, layout } from './view/stage.js';
import { params, Rng, clamp, toHex, setRuntimeSeed, random } from './lib/util.js';
import { Clock, paletteAt } from './env/clock.js';
import { Wind } from './env/wind.js';
import { pointers, initInput, updateInput, onFirstGesture } from './env/input.js';
import { TREE } from './data/tree.js';
import { layoutSky, renderSky, drawSky, drawMist } from './view/sky.js';
import { initTree, layoutTree, tintTree, updateTree, drawTree } from './view/tree.js';
import { initRacemes, layoutRacemes, tintRacemes, updateRacemes, drawRacemes, drawRacemeGlow } from './view/racemes.js';
import { initPetals, updatePetals, drawAirPetals, drawGroundPetals, burstAt, resetPetals } from './view/petals.js';
import { initGround, layoutGround, drawGround } from './view/ground.js';
import { updateBirds, drawFarBirds, drawPerchedBirds, drawNearBirds, drawGroundBirds, resetBirds, spawnMejiro, spawnSwallows, spawnFlock, spawnSparrows } from './view/birds.js';
import { initWalkers, layoutWalkers, tintWalkers, updateWalkers, drawWalkers, spawnWalker } from './view/walkers.js';
import { unlockAudio, setAudioActive, setMuted, isMuted } from './audio/engine.js';
import { startAmbience, updateAmbience, rustleTouch } from './audio/ambience.js';
import * as V from './audio/voices.js';
import { Director } from './director.js';

// 一棵树只开一种颜色：每次进来随机是紫藤、白藤或红藤（?fuji= 可指定）
const CULTIVARS = {
  violet: {
    w: 0.6,
    sprites: [1, 2, 3].map((i) => `/img/raceme-violet-${i}.webp`),
    weights: [0.42, 0.3, 0.28],
    petals: [[150, 112, 205], [122, 84, 182], [186, 160, 228], [214, 198, 238], [104, 70, 160]],
    glow: [160, 118, 255],
  },
  white: {
    w: 0.2,
    sprites: [1, 2, 3].map((i) => `/img/raceme-white-${i}.webp`),
    weights: [0.5, 0.25, 0.25],
    petals: [[246, 243, 248], [234, 231, 240], [250, 248, 238], [226, 224, 236]],
    glow: [215, 214, 255],
  },
  pink: {
    w: 0.2,
    sprites: [1, 2, 3].map((i) => `/img/raceme-pink-${i}.webp`),
    weights: [0.5, 0.28, 0.22],
    petals: [[238, 172, 206], [218, 126, 174], [246, 208, 226], [204, 116, 164]],
    glow: [255, 150, 210],
  },
};

const seed = params.seed != null ? params.seed >>> 0 : (Math.random() * 4294967296) >>> 0;
S.seed = seed;
setRuntimeSeed(seed);
const rng = new Rng(seed);
const names = Object.keys(CULTIVARS);
const fuji = names.includes(params.fuji) ? params.fuji : names[rng.weighted(names.map((n) => CULTIVARS[n].w))];
const cultivar = CULTIVARS[fuji];
S.layoutJitter = { x: rng.range(-0.025, 0.025), s: rng.range(0.96, 1.03) };
S.revealDur = 2.8;

const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
let paused = motion.matches;
let manualPause = false;
let frameId = null;
const clock = new Clock();
const wind = new Wind();
const director = new Director();
let ready = false;
let walkersRequested = false;
let palTimer = 0.5;
const themeMeta = document.querySelector('meta[name="theme-color"]');

const canvas = document.getElementById('fuji');
initStage(canvas);
S.pal = paletteAt(clock.hour());
S.hour = S.pal.hour;
layout();
layoutSky(seed);
initInput(canvas);

function enableSound() {
  unlockAudio();
  startAmbience();
}
onFirstGesture(enableSound);

function onPalette() {
  const pal = S.pal;
  renderSky(pal);
  const top = toHex(pal.sky0);
  if (themeMeta?.content !== top) {
    document.documentElement.style.background = top;
    if (themeMeta) themeMeta.content = top;
  }
  if (!ready) return;
  tintTree(pal);
  tintRacemes(pal);
  tintWalkers(pal);
}

function relayout() {
  const { W, H } = S;
  if (!layout()) return;
  const resized = W !== S.W || H !== S.H;
  layoutSky(seed, resized);
  if (ready) {
    layoutTree();
    layoutRacemes(seed, resized);
    layoutGround(seed);
    layoutWalkers(resized);
    if (resized) {
      resetBirds();
      resetPetals();
    }
  }
  onPalette();
  // 写入 canvas.width 会清空画面，即使暂停中也要立即重绘。
  render(0);
}

function loadImg(src, priority = 'auto') {
  return new Promise((res, rej) => {
    const im = new Image();
    im.decoding = 'async';
    im.fetchPriority = priority;
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('load ' + src));
    im.src = src;
  });
}

function onBrush(x, y, energy) {
  if (random() < 0.55 + energy * 0.4) burstAt(x, y, energy);
  rustleTouch(0.25 + energy * 0.6);
  V.brush(clamp((x / S.W) * 2 - 1, -0.9, 0.9), energy);
}

const pauseButton = document.getElementById('pause');
const muteButton = document.getElementById('mute');
const controls = document.querySelector('.controls');
const retryButton = document.getElementById('retry');
let hideControls;

canvas.addEventListener('pointerup', (e) => {
  if (e.pointerType === 'mouse') return;
  controls.classList.add('visible');
  clearTimeout(hideControls);
  hideControls = setTimeout(() => controls.classList.remove('visible'), 3500);
});

function updateControls() {
  pauseButton.textContent = paused ? '继续' : '暂停';
  pauseButton.setAttribute('aria-pressed', String(paused));
  const muted = isMuted();
  muteButton.textContent = muted ? '开声' : '静音';
  muteButton.setAttribute('aria-pressed', String(muted));
}

function syncPlayback() {
  const playing = !paused && !document.hidden;
  setAudioActive(playing);
  if (!playing) {
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
    pointers.clear();
  } else if (frameId === null) {
    requestWalkers();
    last = performance.now();
    palTimer = 0;
    frameId = requestAnimationFrame(frame);
  }
}

function togglePause() {
  paused = !paused;
  manualPause = paused;
  updateControls();
  syncPlayback();
  if (!paused) enableSound();
}

function toggleMute() {
  if (!setMuted(!isMuted())) enableSound();
  updateControls();
}

pauseButton.addEventListener('click', togglePause);
muteButton.addEventListener('click', toggleMute);
retryButton.addEventListener('click', () => location.reload());
document.addEventListener('visibilitychange', syncPlayback);
motion.addEventListener('change', () => {
  paused = manualPause || motion.matches;
  updateControls();
  syncPlayback();
});
window.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.isComposing || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === ' ' || e.code === 'Space') {
    if (e.target.closest?.('button')) return;
    e.preventDefault();
    togglePause();
  } else if (e.key.toLowerCase() === 'm') {
    toggleMute();
  }
});
updateControls();

async function optionalImage(src, priority) {
  try {
    return await loadImg(src, priority);
  } catch (error) {
    console.warn(error.message);
    return null;
  }
}

function requestWalkers() {
  if (!ready || walkersRequested || paused || document.hidden) return;
  walkersRequested = true;
  loadWalkers().catch(console.warn);
}

async function loadWalkers() {
  const [walk, look] = await Promise.all([
    optionalImage('/img/walker-walk.webp', 'low'),
    optionalImage('/img/walker-look.webp', 'low'),
  ]);
  if (!walk) return;
  initWalkers(walk, look || walk);
  layoutWalkers();
  tintWalkers(S.pal);
}

async function boot() {
  const [tree, ...sprites] = await Promise.all([
    loadImg(TREE.src, 'high'),
    ...cultivar.sprites.map((src) => optionalImage(src)),
  ]);
  initTree(tree);
  initRacemes(sprites, cultivar, onBrush);
  initPetals(cultivar.petals);
  initGround(cultivar);
  // 静态首帧直接按盛放状态布局，无需在主线程预跑 150 帧物理。
  S.revealT0 = paused ? -Infinity : S.t + 0.15;
  S.reveal = paused ? 1 : 0;
  layoutTree();
  layoutRacemes(seed);
  layoutGround(seed);
  ready = true;
  onPalette();
  director.start(S.t);
  document.documentElement.dataset.fuji = fuji;
  if (paused) render(0);
  requestWalkers();
}

function step(dt) {
  S.dt = dt;
  S.t += dt;
  palTimer -= dt;
  if (palTimer <= 0) {
    palTimer = params.speed > 1 ? 0.1 : 0.5;
    S.pal = paletteAt(clock.hour());
    S.hour = S.pal.hour;
    onPalette();
  }
  updateInput(dt);
  wind.update(dt, S.t, S.W, S.pal);
  if (ready) {
    S.reveal = clamp((S.t - S.revealT0) / S.revealDur, 0, 1);
    updateTree(dt, wind);
    const sub = dt > 1 / 45 ? 2 : 1;
    for (let i = 0; i < sub; i++) updateRacemes(dt / sub, wind, pointers);
    updatePetals(dt, wind, S.reveal >= 1);
    updateBirds(dt, wind, pointers);
    updateWalkers(dt);
    director.update(S.t, S.pal);
  }
  updateAmbience(dt, S.t, wind, S.pal);
}

function render(dt = S.dt) {
  const ctx = S.ctx;
  const pal = S.pal;
  drawSky(ctx, pal, S.t, dt, wind);
  if (!ready) return;
  drawFarBirds(ctx, pal);
  drawRacemes(ctx, 0, pal);
  drawTree(ctx);
  drawGround(ctx, pal, S.t, wind);
  drawGroundPetals(ctx, pal);
  drawGroundBirds(ctx);
  drawWalkers(ctx, pal);
  drawRacemes(ctx, 1, pal);
  drawPerchedBirds(ctx);
  drawRacemes(ctx, 2, pal);
  drawRacemeGlow(ctx, pal);
  drawAirPetals(ctx, pal);
  drawNearBirds(ctx);
  drawMist(ctx, pal, wind);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

// 自适应画质：主线程每帧耗时持续偏高就降分辨率
let last = performance.now();
let work = 8, workT = 0, coolT = 0;
function frame(now) {
  frameId = requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (!(dt > 0)) return;
  if (dt > 0.1) dt = 0.1;
  const t0 = performance.now();
  step(dt);
  render();
  const spent = performance.now() - t0;
  work += (spent - work) * 0.05;
  if (ready && S.reveal >= 1) {
    workT = work > 15 ? workT + dt : 0;
    coolT = work < 9 ? coolT + dt : 0;
    if (workT > 3 && S.qualityLevel < QUALITY_LEVELS.length - 1) {
      S.qualityLevel++;
      S.quality = QUALITY_LEVELS[S.qualityLevel];
      workT = 0;
      coolT = 0;
      relayout();
    } else if (coolT > 20 && S.qualityLevel > 0) {
      S.qualityLevel--;
      S.quality = QUALITY_LEVELS[S.qualityLevel];
      workT = 0;
      coolT = 0;
      relayout();
    }
  }
}

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(relayout, 160);
});

onPalette();
render(0);
syncPlayback();
boot().catch((error) => {
  console.error(error);
  retryButton.hidden = false;
});

// 调试 / 截图用（控制台）：__fuji.spawn.mejiro() 等
window.__fuji = {
  S, wind, fuji, seed, V,
  spawn: { mejiro: spawnMejiro, swallow: spawnSwallows, flock: spawnFlock, sparrow: spawnSparrows, walker: spawnWalker },
  gust(s = 0.8, dir = 1) {
    wind.gusts.push({ t0: S.t, s, dir, c: S.W * 0.6, rise: 1, dur: 4, fall: 2, seed: random() * 100 });
  },
};
