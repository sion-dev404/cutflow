// 재생 엔진: 프레임 그리기, 미디어 동기화, 오디오 그래프
import { S, emit, trackById, projDur, isAV, spanEnd, nextTransClip, transDur } from './store.js';
import { animState, applyTransition, applyReveal } from './motion.js';
import { drawProc } from './procedural.js';
import { shapePath, SHAPE_META } from './shapes.js';
import { clamp } from './ui.js';
import { iconData, loadIcons } from './iconify.js';

const PI = Math.PI;
export const view = { canvas: null, overlay: null };
export let boxes = [];          // 마지막 프레임의 요소 영역 (미리보기 선택용)
let target = null;              // 내보내기용 캔버스

export const FILTER_OK = (() => {
  const c = document.createElement('canvas').getContext('2d');
  if (!('filter' in c)) return false;
  c.filter = 'blur(1px)';
  return c.filter === 'blur(1px)';
})();

// ---------- 오디오 ----------
let actx = null, master = null, recDest = null;
export function audioCtx() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    actx = new AC();
    master = actx.createGain();
    master.connect(actx.destination);
    if (actx.createMediaStreamDestination) { recDest = actx.createMediaStreamDestination(); master.connect(recDest); }
    for (const p of pool.values()) connect(p);
  }
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
export const recordStream = () => recDest?.stream || null;
export function setMasterVolume(v) { if (master) master.gain.value = v; }

const pool = new Map();   // clipId -> {el, mediaId, gain}
let needUnlock = false;
const unlock = () => {
  audioCtx();
  if (!needUnlock) return;
  needUnlock = false;
  for (const p of pool.values()) if (p.el.muted) p.el.muted = false;
};
addEventListener('pointerdown', unlock, true);
addEventListener('keydown', unlock, true);
let poolBox;
function connect(p) {
  if (p.gain || !actx) return;
  try {
    const src = actx.createMediaElementSource(p.el);
    const g = actx.createGain();
    src.connect(g); g.connect(master);
    p.gain = g;
  } catch (e) { console.warn(e); }
}
function avEl(c) {
  let p = pool.get(c.id);
  const m = S.media.get(c.mediaId);
  if (!m) return null;
  if (p && p.mediaId !== c.mediaId) { dispose(c.id, p); p = null; }
  if (!p) {
    if (!poolBox) { poolBox = document.createElement('div'); poolBox.className = 'media-pool'; document.body.append(poolBox); }
    const el = document.createElement(m.type === 'audio' ? 'audio' : 'video');
    el.preload = 'auto'; el.playsInline = true; el.setAttribute('playsinline', '');
    el.preservesPitch = true;
    if (m.remote) el.crossOrigin = 'anonymous';
    el.src = m.url;
    p = { el, mediaId: c.mediaId, gain: null, pending: null };
    el.addEventListener('seeked', () => {
      if (p.pending != null) { const t = p.pending; p.pending = null; if (Math.abs(el.currentTime - t) > 0.03) el.currentTime = t; }
      requestDraw();
    });
    el.addEventListener('loadeddata', requestDraw);
    poolBox.append(el);
    connect(p);
    pool.set(c.id, p);
  }
  return p;
}
function dispose(id, p) {
  p.el.pause(); p.el.removeAttribute('src'); try { p.el.load(); } catch {}
  p.gain?.disconnect(); p.el.remove(); pool.delete(id);
}
export function disposeAll() { for (const [id, p] of pool) dispose(id, p); imgs.clear(); }

const imgs = new Map();
const urlImgs = new Map();
export function imgUrl(url) {
  let i = urlImgs.get(url);
  if (!i) { i = new Image(); i.crossOrigin = 'anonymous'; i.onload = requestDraw; i.src = url; urlImgs.set(url, i); }
  return i;
}
export function iconUrl(ic) {
  const [pre, name] = ic.id.split(':');
  return 'https://api.iconify.design/' + pre + '/' + name + '.svg?height=512' + (ic.color ? '&color=' + encodeURIComponent(ic.color) : '');
}
function imgFor(mid) {
  let i = imgs.get(mid);
  const m = S.media.get(mid);
  if (!i && m) { i = new Image(); if (m.remote) i.crossOrigin = 'anonymous'; i.onload = requestDraw; i.src = m.url; imgs.set(mid, i); }
  return i;
}

function audioLevel(c, t) {
  const tr = trackById(c.track);
  if (c.muted || tr?.muted) return 0;
  const lt = t - c.start;
  let v = c.volume;
  if (c.fadeIn > 0) v *= clamp(lt / c.fadeIn, 0, 1);
  if (c.fadeOut > 0) v *= clamp((c.dur - lt) / c.fadeOut, 0, 1);
  return v;
}

function syncMedia(playing) {
  const P = S.project; if (!P) return;
  const t = S.time;
  const live = new Set();
  for (const c of P.clips) {
    if (!isAV(c)) continue;
    live.add(c.id);
    const active = t >= c.start && t < c.start + c.dur;
    const soon = !active && c.start > t && c.start - t < 1.5;
    if (!active && !soon) { const p = pool.get(c.id); if (p && !p.el.paused) p.el.pause(); continue; }
    const p = avEl(c); if (!p) continue;
    const el = p.el;
    const target = active ? c.in + (t - c.start) * c.speed : c.in;
    const v = active ? audioLevel(c, t) : 0;
    if (p.gain) { p.gain.gain.value = v; el.volume = 1; } else el.volume = clamp(v, 0, 1);
    if (playing && active) {
      const rate = clamp(c.speed, 0.0625, 16);
      if (el.playbackRate !== rate) el.playbackRate = rate;
      if (el.paused) {
        if (p.starting) continue;
        if (Math.abs(el.currentTime - target) > 0.05) el.currentTime = target;
        p.starting = true;
        el.play().then(() => { p.starting = false; }, err => {
          // 자동 재생이 막히면 음소거로라도 화면은 재생
          if (err?.name === 'NotAllowedError' && !el.muted) { el.muted = true; needUnlock = true; el.play().catch(() => {}).finally(() => (p.starting = false)); }
          else p.starting = false;
        });
      } else if (Math.abs(el.currentTime - target) > 0.3 + 0.1 * c.speed) el.currentTime = target;
    } else {
      if (!el.paused) el.pause();
      if (el.seeking) p.pending = target;
      else if (Math.abs(el.currentTime - target) > 0.03) el.currentTime = target;
    }
  }
  for (const [id, p] of pool) if (!live.has(id)) dispose(id, p);
}

// ---------- 재생 제어 ----------
let t0 = 0, tStart = 0, raf = 0;
export function play() {
  if (S.playing || !S.project) return;
  audioCtx();
  const end = projDur();
  if (end <= 0) return;
  if (S.time >= end - 0.02) S.time = 0;
  S.playing = true; t0 = performance.now(); tStart = S.time;
  syncMedia(true);
  emit('play');
  cancelAnimationFrame(raf); clearTimeout(tmr); schedule();
}
function loop() {
  if (!S.playing) return;
  S.time = tStart + (performance.now() - t0) / 1000;
  const end = projDur();
  if (S.time >= end) { S.time = end; pause(); emit('ended'); return; }
  syncMedia(true);
  drawNow();
  emit('time');
  schedule();
}
let tmr = 0;
function schedule() {
  // 내보낼 때는 창이 가려져도 프레임이 끊기지 않도록 타이머를 씀
  if (target) { clearTimeout(tmr); tmr = setTimeout(loop, 1000 / 60); }
  else raf = requestAnimationFrame(loop);
}
export function pause() {
  if (!S.playing) { syncMedia(false); requestDraw(); return; }
  S.playing = false;
  for (const p of pool.values()) p.el.pause();
  syncMedia(false); drawNow();
  emit('pause'); emit('time');
}
export const toggle = () => (S.playing ? pause() : play());
export function seek(t) {
  S.time = Math.max(0, Math.min(t, Math.max(projDur(), 0)));
  if (S.playing) { tStart = S.time; t0 = performance.now(); }
  syncMedia(S.playing);
  requestDraw();
  emit('time');
}
let drawQueued = false;
export function requestDraw() {
  if (drawQueued) return;
  drawQueued = true;
  requestAnimationFrame(() => { drawQueued = false; if (!S.playing) { syncMedia(false); drawNow(); } });
}
export function setTarget(cv) { target = cv; }
export function mediaReady() {
  for (const c of S.project.clips) {
    if (c.kind !== 'video') continue;
    if (S.time < c.start || S.time >= c.start + c.dur) continue;
    const p = pool.get(c.id);
    if (!p || p.el.readyState < 2 || p.el.seeking) return false;
  }
  return true;
}

export function drawNow() {
  const P = S.project; if (!P || !view.canvas) return;
  const cv = target || view.canvas;
  const ctx = cv.getContext('2d');
  const b = renderFrame(ctx, cv.width, cv.height, S.time);
  if (target) {
    view.onFrame?.();
    const vx = view.canvas.getContext('2d');
    vx.setTransform(1, 0, 0, 1, 0, 0);
    vx.drawImage(target, 0, 0, view.canvas.width, view.canvas.height);
  } else {
    boxes = b;
    view.overlay?.(ctx);
  }
}

// ---------- 그리기 ----------
const ease = p => 1 - Math.pow(1 - p, 3);
const back = p => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); };
const bounce = p => {
  const n = 7.5625, d = 2.75;
  if (p < 1 / d) return n * p * p;
  if (p < 2 / d) return n * (p -= 1.5 / d) * p + 0.75;
  if (p < 2.5 / d) return n * (p -= 2.25 / d) * p + 0.9375;
  return n * (p -= 2.625 / d) * p + 0.984375;
};


export function cssFilter(f, extraBlur = 0, k = 1, withBlur = true) {
  const p = [];
  if (f.brightness !== 100) p.push(`brightness(${f.brightness}%)`);
  if (f.contrast !== 100) p.push(`contrast(${f.contrast}%)`);
  if (f.saturate !== 100) p.push(`saturate(${f.saturate}%)`);
  if (f.hue) p.push(`hue-rotate(${f.hue}deg)`);
  if (f.grayscale) p.push(`grayscale(${f.grayscale}%)`);
  if (f.sepia) p.push(`sepia(${f.sepia}%)`);
  if (f.invert) p.push(`invert(${f.invert}%)`);
  const b = (withBlur ? f.blur : 0) + extraBlur;
  if (b > 0) p.push(`blur(${(b * k).toFixed(2)}px)`);
  return p.length ? p.join(' ') : 'none';
}
const hasColorFilter = f => f.brightness !== 100 || f.contrast !== 100 || f.saturate !== 100 || f.grayscale || f.sepia || f.invert;

const layers = [document.createElement('canvas'), document.createElement('canvas')];
const tiny = document.createElement('canvas'), tinyCtx = tiny.getContext('2d');
const fxTmp = document.createElement('canvas'), fxCtx = fxTmp.getContext('2d');
const baseCv = document.createElement('canvas'), baseCtx = baseCv.getContext('2d');
let noiseCv = null;
function noisePattern(lx) {
  if (!noiseCv) {
    noiseCv = document.createElement('canvas'); noiseCv.width = noiseCv.height = 160;
    const x = noiseCv.getContext('2d'), d = x.createImageData(160, 160);
    for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    x.putImageData(d, 0, 0);
  }
  return lx.createPattern(noiseCv, 'repeat');
}
const hash = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
export const FX = [['none', '없음', '기본'],
  ['grain', '필름 노이즈', '필름·레트로'], ['vhs', 'VHS', '필름·레트로'], ['scan', '주사선', '필름·레트로'], ['oldtv', '브라운관 TV', '필름·레트로'], ['leak', '빛 번짐', '필름·레트로'], ['flash', '플래시', '필름·레트로'], ['night', '야간 투시', '필름·레트로'],
  ['glitch', '글리치', '색·왜곡'], ['rgb', 'RGB 분리', '색·왜곡'], ['chromatic', '색수차', '색·왜곡'], ['thermal', '열화상', '색·왜곡'], ['duo', '듀오톤 보라', '색·왜곡'], ['duoPink', '듀오톤 분홍', '색·왜곡'], ['duoGold', '듀오톤 금빛', '색·왜곡'], ['cyber', '사이버 네온', '색·왜곡'], ['posterize', '포스터', '색·왜곡'],
  ['glow', '은은한 빛', '빛·흐림'], ['dream', '꿈결', '빛·흐림'], ['bloom', '강한 빛 번짐', '빛·흐림'], ['tilt', '미니어처(틸트 시프트)', '빛·흐림'], ['zoomblur', '줌 블러', '빛·흐림'], ['sharpen', '선명하게', '빛·흐림'],
  ['sketch', '연필 스케치', '그림·만화'], ['comic', '만화', '그림·만화'], ['emboss', '엠보스', '그림·만화'], ['halftone', '하프톤 인쇄', '그림·만화'], ['pixelate', '모자이크', '그림·만화'], ['mosaic2', '큰 모자이크', '그림·만화'],
  ['mirror', '거울', '기하·움직임'], ['kaleido', '만화경', '기하·움직임'], ['ripple', '물결 일렁임', '기하·움직임'], ['shake', '카메라 흔들림', '기하·움직임'], ['pulse', '비트 줌', '기하·움직임'], ['wobble', '출렁출렁', '기하·움직임'], ['strobe', '스트로브', '기하·움직임'],
];
const PIXEL_FX = new Set(['posterize', 'thermal', 'night', 'sketch', 'emboss', 'comic', 'sharpen', 'halftone', 'cyber']);
function tinted(w, h, color) {
  const L = baseCv;
  if (fxTmp.width !== w || fxTmp.height !== h) { fxTmp.width = w; fxTmp.height = h; }
  fxCtx.globalCompositeOperation = 'source-over'; fxCtx.globalAlpha = 1;
  fxCtx.clearRect(0, 0, w, h); fxCtx.drawImage(L, 0, 0);
  if (color) { fxCtx.globalCompositeOperation = 'multiply'; fxCtx.fillStyle = color; fxCtx.fillRect(0, 0, w, h); fxCtx.globalCompositeOperation = 'destination-in'; fxCtx.drawImage(L, 0, 0); fxCtx.globalCompositeOperation = 'source-over'; }
  return fxTmp;
}
function pixelFx(lx, w, h, fx, lt) {
  let img; try { img = lx.getImageData(0, 0, w, h); } catch { return; }
  const d = img.data, src = new Uint8ClampedArray(d), n = w * h;
  const gray = i => src[i] * 0.299 + src[i + 1] * 0.587 + src[i + 2] * 0.114;
  const edge = (x, y) => { // 소벨 경계선
    if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) return 0;
    const g = (xx, yy) => gray((yy * w + xx) * 4);
    const gx = -g(x - 1, y - 1) - 2 * g(x - 1, y) - g(x - 1, y + 1) + g(x + 1, y - 1) + 2 * g(x + 1, y) + g(x + 1, y + 1);
    const gy = -g(x - 1, y - 1) - 2 * g(x, y - 1) - g(x + 1, y - 1) + g(x - 1, y + 1) + 2 * g(x, y + 1) + g(x + 1, y + 1);
    return Math.hypot(gx, gy);
  };
  if (fx === 'posterize') { for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) d[i + k] = Math.round(d[i + k] / 255 * 4) / 4 * 255; }
  else if (fx === 'thermal') { const stops = [[20, 0, 80], [120, 0, 160], [230, 40, 90], [255, 150, 0], [255, 240, 120], [255, 255, 255]]; for (let i = 0; i < d.length; i += 4) { const v = gray(i) / 255 * (stops.length - 1), a = Math.min(stops.length - 2, Math.floor(v)), f = v - a; for (let k = 0; k < 3; k++) d[i + k] = stops[a][k] + (stops[a + 1][k] - stops[a][k]) * f; } }
  else if (fx === 'night') { for (let i = 0; i < d.length; i += 4) { const v = Math.min(255, gray(i) * 1.5 + (hash(i + Math.floor(lt * 20)) - 0.5) * 40); d[i] = v * 0.15; d[i + 1] = v; d[i + 2] = v * 0.25; } }
  else if (fx === 'cyber') { for (let i = 0; i < d.length; i += 4) { const v = gray(i) / 255; d[i] = Math.min(255, 40 + v * 255 * 0.9 + (v > 0.6 ? 80 : 0)); d[i + 1] = Math.min(255, v * 200 * (1 - Math.abs(v - 0.5))); d[i + 2] = Math.min(255, 120 + v * 200); } }
  else if (fx === 'sharpen') { const k = [0, -1, 0, -1, 5, -1, 0, -1, 0]; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) for (let c = 0; c < 3; c++) { let a = 0; for (let j = 0; j < 9; j++) a += src[((y + Math.floor(j / 3) - 1) * w + x + (j % 3) - 1) * 4 + c] * k[j]; d[(y * w + x) * 4 + c] = a; } }
  else if (fx === 'emboss') { for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = (y * w + x) * 4; const v = 128 + (gray(((y - 1) * w + x - 1) * 4) * -2 - gray(((y - 1) * w + x) * 4) - gray((y * w + x - 1) * 4) + gray((y * w + x + 1) * 4) + gray(((y + 1) * w + x) * 4) + gray(((y + 1) * w + x + 1) * 4) * 2); d[i] = d[i + 1] = d[i + 2] = v; } }
  else if (fx === 'sketch') { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = 255 - Math.min(255, edge(x, y) * 1.4), i = (y * w + x) * 4; d[i] = v; d[i + 1] = v * 0.98; d[i + 2] = v * 0.94; d[i + 3] = 255; } }
  else if (fx === 'comic') { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, e = edge(x, y) > 110; for (let k = 0; k < 3; k++) d[i + k] = e ? 20 : Math.min(255, Math.round(src[i + k] / 255 * 4) / 4 * 255 * 1.1); } }
  else if (fx === 'halftone') {
    const cell = Math.max(6, Math.round(Math.max(w, h) / 70)); lx.putImageData(img, 0, 0); lx.fillStyle = '#f6f1e6'; lx.globalCompositeOperation = 'source-over'; lx.fillRect(0, 0, w, h);
    for (let cy = 0; cy < h; cy += cell) for (let cx = 0; cx < w; cx += cell) { let r = 0, g = 0, b = 0, c = 0; for (let y = cy; y < Math.min(h, cy + cell); y += 2) for (let x = cx; x < Math.min(w, cx + cell); x += 2) { const i = (y * w + x) * 4; r += src[i]; g += src[i + 1]; b += src[i + 2]; c++; } r /= c; g /= c; b /= c; const lum = (r * 0.3 + g * 0.6 + b * 0.1) / 255, rad = (1 - lum) * cell * 0.72 + 0.4; lx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`; lx.beginPath(); lx.arc(cx + cell / 2, cy + cell / 2, rad, 0, Math.PI * 2); lx.fill(); }
    return;
  }
  lx.putImageData(img, 0, 0);
}

function applyFx(lx, L, w, h, fx, lt) {
  if (PIXEL_FX.has(fx)) { pixelFx(lx, w, h, fx, lt); return; }
  const frame = Math.floor(lt * 24);
  if (baseCv.width !== w || baseCv.height !== h) { baseCv.width = w; baseCv.height = h; }
  baseCtx.clearRect(0, 0, w, h); baseCtx.drawImage(L, 0, 0);
  lx.save();
  switch (fx) {
    case 'grain': {
      lx.globalCompositeOperation = 'overlay'; lx.globalAlpha = 0.32;
      lx.translate(-hash(frame) * 160, -hash(frame + 7) * 160);
      lx.fillStyle = noisePattern(lx); lx.fillRect(0, 0, w + 160, h + 160);
      lx.setTransform(1, 0, 0, 1, 0, 0);
      lx.globalCompositeOperation = 'destination-in'; lx.globalAlpha = 1; lx.drawImage(baseCv, 0, 0);
      break;
    }
    case 'scan': case 'vhs': {
      if (fx === 'vhs') {
        const t = tinted(w, h);
        lx.globalCompositeOperation = 'screen'; lx.globalAlpha = 0.3;
        lx.drawImage(t, w * 0.006, 0); lx.drawImage(t, -w * 0.006, 0);
        lx.globalCompositeOperation = 'source-atop'; lx.globalAlpha = 0.18; lx.fillStyle = '#3a0a6a'; lx.fillRect(0, 0, w, h);
        const y = ((lt * 0.15) % 1) * h; lx.globalAlpha = 0.16; lx.fillStyle = '#fff'; lx.fillRect(0, y, w, h * 0.04);
      }
      lx.globalCompositeOperation = 'source-atop'; lx.globalAlpha = fx === 'vhs' ? 0.2 : 0.3; lx.fillStyle = '#000';
      const step = Math.max(2, Math.round(h / 240));
      for (let y = 0; y < h; y += step * 2) lx.fillRect(0, y, w, step);
      break;
    }
    case 'glitch': case 'rgb': {
      if (fx === 'glitch' && hash(frame) > 0.4) {
        const t = tinted(w, h);
        for (let i = 0; i < 6; i++) {
          const y = hash(frame * 3 + i) * h, sh = h * (0.02 + hash(frame + i * 9) * 0.08), off = (hash(frame * 5 + i) - 0.5) * w * 0.12;
          lx.clearRect(0, y, w, sh); lx.drawImage(t, 0, y, w, sh, off, y, w, sh);
        }
      }
      const o = w * (fx === 'rgb' ? 0.012 : 0.004 + hash(frame) * 0.012);
      lx.globalCompositeOperation = 'lighter'; lx.globalAlpha = 0.5;
      lx.drawImage(tinted(w, h, '#ff0000'), o, 0);
      lx.drawImage(tinted(w, h, '#0000ff'), -o, 0);
      lx.globalCompositeOperation = 'destination-in'; lx.globalAlpha = 1; lx.drawImage(baseCv, 0, 0);
      break;
    }
    case 'leak': {
      lx.globalCompositeOperation = 'source-atop';
      for (let i = 0; i < 2; i++) {
        const cx = w * (0.5 + 0.5 * Math.sin(lt * 0.6 + i * 2.4)), cy = h * (0.3 + 0.4 * Math.cos(lt * 0.45 + i));
        const g = lx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.6);
        g.addColorStop(0, i ? 'rgba(255,90,40,0.45)' : 'rgba(255,190,80,0.4)'); g.addColorStop(1, 'rgba(255,120,40,0)');
        lx.fillStyle = g; lx.fillRect(0, 0, w, h);
      }
      break;
    }
    case 'glow': case 'dream': {
      if (!FILTER_OK) break;
      const t = tinted(w, h);
      lx.globalCompositeOperation = 'screen'; lx.globalAlpha = fx === 'dream' ? 0.55 : 0.4;
      lx.filter = 'blur(' + Math.round(Math.max(w, h) / (fx === 'dream' ? 60 : 90)) + 'px)' + (fx === 'dream' ? ' saturate(140%)' : ' brightness(120%)');
      lx.drawImage(t, 0, 0); lx.filter = 'none';
      lx.globalCompositeOperation = 'destination-in'; lx.globalAlpha = 1; lx.drawImage(baseCv, 0, 0);
      break;
    }
    case 'mirror': {
      const t = tinted(w, h);
      lx.clearRect(w / 2, 0, w / 2, h);
      lx.translate(w, 0); lx.scale(-1, 1);
      lx.drawImage(t, 0, 0, w / 2, h, 0, 0, w / 2, h);
      break;
    }
    case 'shake': {
      const t = tinted(w, h);
      const dx = (hash(frame) - 0.5) * w * 0.02, dy = (hash(frame + 3) - 0.5) * h * 0.02;
      lx.clearRect(0, 0, w, h);
      lx.drawImage(t, 0, 0, w, h, dx - w * 0.02, dy - h * 0.02, w * 1.04, h * 1.04);
      break;
    }
    case 'flash': {
      const q = (lt % 1.2) / 1.2, a = q < 0.12 ? 1 - q / 0.12 : 0;
      if (a > 0) { lx.globalCompositeOperation = 'source-atop'; lx.globalAlpha = a * 0.8; lx.fillStyle = '#fff'; lx.fillRect(0, 0, w, h); }
      break;
    }
    case 'oldtv': {
      lx.globalCompositeOperation = 'source-atop'; lx.globalAlpha = 0.28; lx.fillStyle = '#000'; const st = Math.max(2, Math.round(h / 200)); for (let y = 0; y < h; y += st * 2) lx.fillRect(0, y, w, st);
      lx.globalAlpha = 0.07 + 0.05 * hash(Math.floor(lt * 30)); lx.fillStyle = '#9cf'; lx.fillRect(0, 0, w, h); lx.globalAlpha = 1;
      const g = lx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.hypot(w, h) * 0.55); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.65)'); lx.fillStyle = g; lx.fillRect(0, 0, w, h);
      lx.globalCompositeOperation = 'overlay'; lx.globalAlpha = 0.3; lx.fillStyle = noisePattern(lx); lx.fillRect(0, 0, w, h); break;
    }
    case 'chromatic': {
      const t = tinted(w, h), o = w * 0.012;
      lx.globalCompositeOperation = 'lighter'; lx.globalAlpha = 0.55; lx.drawImage(tinted(w, h, '#ff0000'), o, o * 0.4); lx.drawImage(tinted(w, h, '#0000ff'), -o, -o * 0.4);
      lx.globalCompositeOperation = 'destination-in'; lx.globalAlpha = 1; lx.drawImage(baseCv, 0, 0); void t; break;
    }
    case 'bloom': {
      if (!FILTER_OK) break;
      const t = tinted(w, h); lx.globalCompositeOperation = 'screen';
      lx.filter = 'blur(' + Math.round(Math.max(w, h) / 40) + 'px) brightness(130%)'; lx.globalAlpha = 0.7; lx.drawImage(t, 0, 0);
      lx.filter = 'blur(' + Math.round(Math.max(w, h) / 120) + 'px) brightness(115%)'; lx.globalAlpha = 0.5; lx.drawImage(t, 0, 0); lx.filter = 'none';
      lx.globalCompositeOperation = 'destination-in'; lx.globalAlpha = 1; lx.drawImage(baseCv, 0, 0); break;
    }
    case 'tilt': {
      if (!FILTER_OK) break;
      const t = tinted(w, h); lx.save(); lx.filter = 'blur(' + Math.round(Math.max(w, h) / 70) + 'px) saturate(130%)'; lx.drawImage(t, 0, 0); lx.filter = 'none';
      const g = lx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.3, 'rgba(0,0,0,1)'); g.addColorStop(0.7, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      const mk = fxTmp; mk.width = w; mk.height = h; const mc = mk.getContext('2d'); mc.clearRect(0, 0, w, h); mc.drawImage(baseCv, 0, 0); mc.globalCompositeOperation = 'destination-in'; mc.fillStyle = g; mc.fillRect(0, 0, w, h);
      lx.globalCompositeOperation = 'source-over'; lx.drawImage(mk, 0, 0); lx.restore(); break;
    }
    case 'zoomblur': {
      const t = tinted(w, h); lx.globalCompositeOperation = 'source-over'; lx.clearRect(0, 0, w, h);
      for (let i = 0; i < 10; i++) { const sc = 1 + i * 0.012; lx.globalAlpha = 1 / (i + 1.5); lx.drawImage(t, (w - w * sc) / 2, (h - h * sc) / 2, w * sc, h * sc); } break;
    }
    case 'mosaic2': {
      const q = Math.max(16, Math.round(Math.max(w, h) / 18)), pw = Math.max(1, Math.round(w / q)), ph = Math.max(1, Math.round(h / q));
      tiny.width = pw; tiny.height = ph; tinyCtx.clearRect(0, 0, pw, ph); tinyCtx.drawImage(baseCv, 0, 0, pw, ph);
      lx.clearRect(0, 0, w, h); lx.imageSmoothingEnabled = false; lx.drawImage(tiny, 0, 0, w, h); lx.imageSmoothingEnabled = true; break;
    }
    case 'kaleido': {
      const t = tinted(w, h); lx.clearRect(0, 0, w, h);
      for (let i = 0; i < 6; i++) { lx.save(); lx.translate(w / 2, h / 2); lx.rotate(i * Math.PI / 3 + lt * 0.2); if (i % 2) lx.scale(1, -1); lx.beginPath(); lx.moveTo(0, 0); lx.arc(0, 0, Math.hypot(w, h), -Math.PI / 6, Math.PI / 6); lx.closePath(); lx.clip(); lx.drawImage(t, -w / 2, -h / 2); lx.restore(); } break;
    }
    case 'ripple': {
      const t = tinted(w, h); lx.clearRect(0, 0, w, h); const sl = Math.max(2, Math.round(h / 90));
      for (let y = 0; y < h; y += sl) lx.drawImage(t, 0, y, w, sl, Math.sin(y * 0.05 + lt * 4) * w * 0.015, y, w, sl); break;
    }
    case 'pulse': {
      const t = tinted(w, h), q = (lt * 2) % 1, sc = 1 + 0.07 * Math.max(0, 1 - q * 3); lx.clearRect(0, 0, w, h); lx.drawImage(t, (w - w * sc) / 2, (h - h * sc) / 2, w * sc, h * sc); break;
    }
    case 'wobble': {
      const t = tinted(w, h); lx.clearRect(0, 0, w, h); lx.translate(w / 2, h / 2); lx.rotate(Math.sin(lt * 2.5) * 0.04); lx.scale(1.08, 1.08); lx.drawImage(t, -w / 2, -h / 2); break;
    }
    case 'strobe': {
      const on = Math.floor(lt * 6) % 2; if (on) { lx.globalCompositeOperation = 'source-atop'; lx.globalAlpha = 0.5; lx.fillStyle = '#fff'; lx.fillRect(0, 0, w, h); } break;
    }
    case 'duoPink': {
      lx.globalCompositeOperation = 'color'; lx.globalAlpha = 0.9; lx.fillStyle = '#ff4fa3'; lx.fillRect(0, 0, w, h);
      lx.globalCompositeOperation = 'screen'; lx.globalAlpha = 0.25; lx.fillStyle = '#5ce1ff'; lx.fillRect(0, 0, w, h);
      lx.globalCompositeOperation = 'destination-in'; lx.globalAlpha = 1; lx.drawImage(baseCv, 0, 0); break;
    }
    case 'duoGold': {
      lx.globalCompositeOperation = 'color'; lx.globalAlpha = 0.9; lx.fillStyle = '#d9a441'; lx.fillRect(0, 0, w, h);
      lx.globalCompositeOperation = 'multiply'; lx.globalAlpha = 0.3; lx.fillStyle = '#5a3a00'; lx.fillRect(0, 0, w, h);
      lx.globalCompositeOperation = 'destination-in'; lx.globalAlpha = 1; lx.drawImage(baseCv, 0, 0); break;
    }
    case 'duo': {
      lx.globalCompositeOperation = 'color'; lx.globalAlpha = 0.9; lx.fillStyle = '#3a1cff'; lx.fillRect(0, 0, w, h);
      lx.globalCompositeOperation = 'screen'; lx.globalAlpha = 0.3; lx.fillStyle = '#ff3d71'; lx.fillRect(0, 0, w, h);
      lx.globalCompositeOperation = 'destination-in'; lx.globalAlpha = 1; lx.drawImage(baseCv, 0, 0);
      break;
    }
  }
  lx.restore();
}

const pixCtx = layers[1].getContext('2d', { willReadFrequently: true });
function hex2rgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }

function pixelOps(lx, w, h, c) {
  let img;
  try { img = lx.getImageData(0, 0, w, h); } catch { return; }
  const d = img.data, f = c.filter;
  const chroma = c.chroma.on, [kr, kg, kb] = hex2rgb(c.chroma.color), tol = c.chroma.tol;
  const fb = !FILTER_OK && hasColorFilter(f);
  const br = f.brightness / 100, ct = f.contrast / 100, sat = f.saturate / 100, gs = f.grayscale / 100, sp = f.sepia / 100, iv = f.invert / 100;
  // 크로마키는 색차(Cb/Cr) 거리로 판단
  const kY = 0.299 * kr + 0.587 * kg + 0.114 * kb, kCb = kb - kY, kCr = kr - kY;
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i], g = d[i + 1], b = d[i + 2];
    if (chroma) {
      const Y = 0.299 * r + 0.587 * g + 0.114 * b;
      const dist = Math.hypot((b - Y) - kCb, (r - Y) - kCr) / 255;
      if (dist < tol) { d[i + 3] = 0; continue; }
      if (dist < tol + 0.12) {
        d[i + 3] *= (dist - tol) / 0.12;
        // 초록 번짐 줄이기
        const m = Math.max(r, b);
        if (kg > kr && kg > kb && g > m) g = m;
        if (kb > kr && kb > kg && b > Math.max(r, g)) b = Math.max(r, g);
      }
    }
    if (fb) {
      r *= br; g *= br; b *= br;
      r = (r - 128) * ct + 128; g = (g - 128) * ct + 128; b = (b - 128) * ct + 128;
      const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const s2 = sat * (1 - gs);
      r = L + (r - L) * s2; g = L + (g - L) * s2; b = L + (b - L) * s2;
      if (sp) {
        const sr = 0.393 * r + 0.769 * g + 0.189 * b, sg = 0.349 * r + 0.686 * g + 0.168 * b, sb = 0.272 * r + 0.534 * g + 0.131 * b;
        r += (sr - r) * sp; g += (sg - g) * sp; b += (sb - b) * sp;
      }
      if (iv) { r += (255 - 2 * r) * iv; g += (255 - 2 * g) * iv; b += (255 - 2 * b) * iv; }
    }
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
  lx.putImageData(img, 0, 0);
}

function drawSource(ctx, c, src, sw, sh, w, h, extraBlur, k, devScale, lt = 0, pix = 0) {
  const cr = c.crop;
  const sx = sw * cr.l, sy = sh * cr.t, sW = Math.max(1, sw * (1 - cr.l - cr.r)), sH = Math.max(1, sh * (1 - cr.t - cr.b));
  const f = c.filter;
  const fx = c.fx && c.fx !== 'none' ? c.fx : null;
  const needLayer = fx || pix > 0.001 || c.chroma.on || f.temp || f.vignette || f.tint || f.fade || f.grain || (!FILTER_OK && hasColorFilter(f));
  if (!needLayer) {
    if (FILTER_OK) ctx.filter = cssFilter(f, extraBlur, k);
    ctx.drawImage(src, sx, sy, sW, sH, -w / 2, -h / 2, w, h);
    ctx.filter = 'none';
    return;
  }
  const px = c.chroma.on || (!FILTER_OK && hasColorFilter(f)) || PIXEL_FX.has(fx);
  const cap = px ? 960 : 1920;
  let lw = Math.max(2, Math.round(Math.abs(w * devScale))), lh = Math.max(2, Math.round(Math.abs(h * devScale)));
  const sc = Math.min(1, cap / Math.max(lw, lh)); lw = Math.round(lw * sc); lh = Math.round(lh * sc);
  const L = px ? layers[1] : layers[0];
  if (L.width !== lw || L.height !== lh) { L.width = lw; L.height = lh; }
  const lx = px ? pixCtx : L.getContext('2d');
  lx.globalCompositeOperation = 'source-over';
  lx.clearRect(0, 0, lw, lh);
  if (FILTER_OK) lx.filter = cssFilter(f, 0, 1, false);
  if (fx === 'pixelate' || pix > 0.001) {
    const q = pix > 0.001 ? Math.max(3, Math.round(Math.max(lw, lh) / (6 + (1 - pix) * 120))) : Math.max(8, Math.round(Math.max(lw, lh) / 48));
    const pw = Math.max(1, Math.round(lw / q)), ph = Math.max(1, Math.round(lh / q));
    if (tiny.width !== pw || tiny.height !== ph) { tiny.width = pw; tiny.height = ph; }
    tinyCtx.clearRect(0, 0, pw, ph);
    tinyCtx.drawImage(src, sx, sy, sW, sH, 0, 0, pw, ph);
    lx.imageSmoothingEnabled = false; lx.drawImage(tiny, 0, 0, lw, lh); lx.imageSmoothingEnabled = true;
  } else lx.drawImage(src, sx, sy, sW, sH, 0, 0, lw, lh);
  lx.filter = 'none';
  if (px) pixelOps(lx, lw, lh, c);
  if (fx) applyFx(lx, L, lw, lh, fx, lt);
  if (f.tint) { lx.globalCompositeOperation = 'source-atop'; lx.globalAlpha = Math.min(1, f.tint / 100 * 0.55); lx.fillStyle = f.tintColor || '#ff8800'; lx.fillRect(0, 0, lw, lh); lx.globalAlpha = 1; }
  if (f.fade) { lx.globalCompositeOperation = 'source-atop'; lx.globalAlpha = Math.min(1, f.fade / 100 * 0.4); lx.fillStyle = '#dcdce4'; lx.fillRect(0, 0, lw, lh); lx.globalAlpha = 1; }
  if (f.grain) { lx.globalCompositeOperation = 'overlay'; lx.globalAlpha = Math.min(1, f.grain / 100 * 0.6); const gp = noisePattern(lx); lx.save(); lx.translate(-hash(Math.floor(lt * 24)) * 160, -hash(Math.floor(lt * 24) + 5) * 160); lx.fillStyle = gp; lx.fillRect(0, 0, lw + 160, lh + 160); lx.restore(); lx.globalAlpha = 1; lx.globalCompositeOperation = 'source-over'; }
  if (f.temp) {
    lx.globalCompositeOperation = 'source-atop';
    const a = Math.abs(f.temp) / 100 * 0.32;
    lx.fillStyle = f.temp > 0 ? `rgba(255,136,20,${a})` : `rgba(20,120,255,${a})`;
    lx.fillRect(0, 0, lw, lh);
  }
  if (f.vignette) {
    lx.globalCompositeOperation = 'source-atop';
    const g = lx.createRadialGradient(lw / 2, lh / 2, Math.min(lw, lh) * 0.25, lw / 2, lh / 2, Math.hypot(lw, lh) / 2);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${f.vignette / 100})`);
    lx.fillStyle = g; lx.fillRect(0, 0, lw, lh);
  }
  lx.globalCompositeOperation = 'source-over';
  const b = f.blur + extraBlur;
  if (FILTER_OK && b > 0) ctx.filter = `blur(${(b * k).toFixed(2)}px)`;
  ctx.drawImage(L, -w / 2, -h / 2, w, h);
  ctx.filter = 'none';
}

export const FONT_STACK = f => `"${f}", "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

function textMetrics(ctx, c, u) {
  const T = c.text;
  const px = T.size * u;
  ctx.font = `${T.italic ? 'italic ' : ''}${T.bold ? 800 : 400} ${px}px ${FONT_STACK(T.font)}`;
  const content = T.upper ? T.content.toUpperCase() : T.content;
  const lines = content.split('\n');
  const sp = T.spacing * u;
  const widths = lines.map(l => ctx.measureText(l).width + Math.max(0, [...l].length - 1) * sp);
  const lh = px * T.lineH;
  const w = Math.max(10, ...widths), h = Math.max(lh, lines.length * lh);
  const pad = T.bg ? T.bgPad * u : 0;
  return { px, lines, widths, lh, w: w + pad * 2, h: h + pad * 2, tw: w, th: h, pad, sp };
}

const hsh = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
// 글자 하나에 적용되는 움직임 (글자 단위 애니메이션)
function charFx(T, c, ci, total, lt, px, st) {
  const r = { a: 1, dx: 0, dy: 0, s: 1, sx: 1, rot: 0, color: T.color, ch: null };
  const p = (delay, dur = 0.45) => clamp((lt - ci * delay) / dur, 0, 1);
  switch (T.anim) {
    case 'typewriter': if (ci >= st.shown) r.a = 0; break;
    case 'words': if (st.wi > st.wordsShown) r.a = 0; else if (st.wi === st.wordsShown) { r.a = st.wordP; r.dy = (1 - ease(st.wordP)) * px * 0.4; } break;
    case 'wave': r.dy = Math.sin(lt * 6 - ci * 0.5) * px * 0.15; break;
    case 'rainbow': r.color = `hsl(${(ci * 25 + lt * 120) % 360},90%,60%)`; break;
    case 'jelly': r.s = 1 + Math.sin(lt * 8 - ci * 0.6) * 0.12; break;
    case 'riseChars': { const q = p(0.05); r.dy = (1 - ease(q)) * px * 0.8; r.a = q; break; }
    case 'fadeChars': r.a = p(0.06, 0.5); break;
    case 'popChars': { const q = p(0.05, 0.4); r.s = q > 0 ? Math.max(0, back(q)) : 0; r.a = q > 0 ? 1 : 0; break; }
    case 'dropChars': { const q = p(0.05, 0.55); r.dy = -(1 - bounce(q)) * px * 1.6; r.a = q > 0 ? 1 : 0; break; }
    case 'flipChars': { const q = p(0.05, 0.5); r.sx = Math.max(0.01, ease(q)); r.a = q > 0 ? 1 : 0; break; }
    case 'blurChars': { const q = p(0.05, 0.6); r.s = 1.5 - 0.5 * ease(q); r.a = q; break; }
    case 'scramble': { const q = p(0.04, 0.7); r.a = q > 0 ? 1 : 0; if (q < 1 && q > 0) r.ch = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ가나다라마바사아자차카타파하'[Math.floor(hsh(ci + Math.floor(lt * 20), 7) * 40)]; break; }
    case 'shakeChars': r.dx = (hsh(ci + Math.floor(lt * 24), 2) - 0.5) * px * 0.12; r.dy = (hsh(ci + Math.floor(lt * 24), 3) - 0.5) * px * 0.12; break;
    case 'strobeColor': r.color = (Math.floor(lt * 8 + ci) % 2) ? T.color : (T.color2 || '#ffe14d'); break;
    case 'neonFlicker': r.a = hsh(Math.floor(lt * 12) + ci * 7, 4) > 0.15 ? 1 : 0.2; break;
    case 'heartbeat': { const q = lt % 1; r.s = 1 + (q < 0.15 ? q / 0.15 : q < 0.3 ? (0.3 - q) / 0.15 : 0) * 0.15; break; }
    case 'karaoke': if (ci / Math.max(1, total) < clamp(lt / Math.max(0.5, c.dur * 0.8), 0, 1)) r.color = T.color2 || '#ffe14d'; break;
    case 'spinChars': { const q = p(0.05, 0.6); r.rot = (1 - ease(q)) * 360; r.a = q > 0 ? 1 : 0; break; }
    case 'zoomChars': { const q = p(0.05, 0.5); r.s = 3 - 2 * ease(q); r.a = q; break; }
    case 'slideChars': { const q = p(0.05, 0.5); r.dx = -(1 - ease(q)) * px * 2; r.a = q; break; }
  }
  return r;
}

// 글자(또는 한 줄)를 입체·외곽선·색 분리 등을 포함해 그림
function paintGlyphs(ctx, T, str, x, y, u, k, fill, shadowOn) {
  const setShadow = () => { if (shadowOn && T.shadow) { ctx.shadowColor = T.shadowColor; ctx.shadowBlur = T.shadow * u * k; ctx.shadowOffsetY = T.shadow * u * k * 0.25; } };
  const noShadow = () => { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; };
  if (T.depth) {
    const n = Math.max(1, Math.round(T.depth * u)), ang = (T.depthAngle ?? 45) * Math.PI / 180;
    noShadow(); ctx.fillStyle = T.depthColor || '#000000'; ctx.strokeStyle = T.depthColor || '#000000'; ctx.lineWidth = (T.stroke || 0) * u * 2;
    for (let i = n; i >= 1; i -= (n > 24 ? 2 : 1)) { const ox = Math.cos(ang) * i, oy = Math.sin(ang) * i; if (T.stroke) ctx.strokeText(str, x + ox, y + oy); ctx.fillText(str, x + ox, y + oy); if (i === n) { setShadow(); ctx.fillText(str, x + ox, y + oy); noShadow(); } }
  } else setShadow();
  if (T.stroke2) { ctx.lineWidth = ((T.stroke || 0) + T.stroke2) * u * 2; ctx.strokeStyle = T.stroke2Color || '#ffffff'; ctx.strokeText(str, x, y); }
  if (T.stroke) { ctx.lineWidth = T.stroke * u * 2; ctx.strokeStyle = T.strokeColor; ctx.strokeText(str, x, y); }
  if (T.split) { const d = T.split * u; ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = '#ff2d55'; ctx.fillText(str, x - d, y); ctx.fillStyle = '#00e5ff'; ctx.fillText(str, x + d, y); ctx.restore(); }
  ctx.fillStyle = fill; ctx.fillText(str, x, y);
  noShadow();
}

function drawText(ctx, c, lt, u, k) {
  const T = c.text;
  const m = textMetrics(ctx, c, u);
  const { lines, widths, lh, tw, th, px, sp } = m;
  if (T.bg) {
    ctx.save();
    ctx.globalAlpha *= T.bgAlpha;
    ctx.fillStyle = T.bgColor;
    ctx.beginPath();
    rr(ctx, -m.w / 2, -m.h / 2, m.w, m.h, T.bgRadius * u);
    ctx.fill();
    ctx.restore();
  }
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  // 그라데이션 글자색
  let fill = T.color;
  if (T.grad && T.color2) {
    const ang = (T.gradAngle ?? 90) * Math.PI / 180, dx = Math.cos(ang) * tw / 2, dy = Math.sin(ang) * th / 2;
    const g = ctx.createLinearGradient(-dx, -dy, dx, dy); g.addColorStop(0, T.color); g.addColorStop(1, T.color2); fill = g;
  }
  // 글자 단위 애니메이션 준비
  const total = lines.reduce((a, l) => a + [...l].length, 0);
  const typeDur = Math.min(2.5, Math.max(0.4, c.dur * 0.6));
  const st = { shown: Infinity, wordsShown: Infinity, wordP: 1, wi: 0 };
  if (T.anim === 'typewriter') st.shown = Math.floor(total * clamp(lt / typeDur, 0, 1));
  if (T.anim === 'words') {
    const nWords = lines.reduce((a, l) => a + l.split(' ').length, 0);
    const per = typeDur / Math.max(1, nWords);
    st.wordsShown = Math.floor(lt / per); st.wordP = clamp((lt - st.wordsShown * per) / per, 0, 1);
  }
  const perChar = (T.anim && T.anim !== 'none') || sp !== 0;
  let ci = 0;
  lines.forEach((line, li) => {
    const y = -th / 2 + lh * (li + 0.5);
    const lw = widths[li];
    const x0 = T.align === 'left' ? -tw / 2 : T.align === 'right' ? tw / 2 - lw : -lw / 2;
    if (T.hl && line.trim()) { ctx.save(); ctx.globalAlpha *= (T.hlAlpha ?? 0.9); ctx.fillStyle = T.hl; const pad = px * 0.12; ctx.fillRect(x0 - pad, y - lh * 0.46, lw + pad * 2, lh * 0.92); ctx.restore(); }
    ctx.textAlign = 'left';
    if (!perChar) { paintGlyphs(ctx, T, line, x0, y, u, k, fill, true); return; }
    const chars = [...line];
    let x = x0;
    chars.forEach(ch => {
      const cw = ctx.measureText(ch).width;
      if (ch === ' ') st.wi++;
      const f = charFx(T, c, ci, total, lt, px, st);
      if (T.anim === 'glow') { ctx.shadowColor = T.color; ctx.shadowBlur = (10 + 10 * Math.sin(lt * 4)) * u * k; }
      if (f.a > 0.001 && ch !== ' ') {
        ctx.save();
        ctx.globalAlpha *= f.a;
        ctx.translate(x + cw / 2 + f.dx, y + f.dy);
        if (f.rot) ctx.rotate(f.rot * Math.PI / 180);
        if (f.s !== 1 || f.sx !== 1) ctx.scale(f.s * f.sx, f.s);
        paintGlyphs(ctx, T, f.ch || ch, -cw / 2, 0, u, k, f.color === T.color ? fill : f.color, T.anim !== 'glow');
        ctx.restore();
      }
      x += cw + sp; ci++;
    });
    st.wi++;
  });
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  return m;
}

export function rr(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export { shapePath };

function fillFor(ctx, a, b, grad, w, h, angle = 0) {
  if (!grad) return a;
  const r = angle * PI / 180, L = Math.hypot(w, h) / 2;
  const g = ctx.createLinearGradient(-Math.cos(r) * L, -Math.sin(r) * L, Math.cos(r) * L, Math.sin(r) * L);
  g.addColorStop(0, a); g.addColorStop(1, b);
  return g;
}


// 빠른 내보내기 때 동영상 프레임을 직접 공급하는 함수 (없으면 재생용 video 요소 사용)
let frameSource = null;
export function setFrameSource(f) { frameSource = f; }
export const skipTracks = new Set();
export const flags = { hideCaps: false };
function transOf(c, t) {
  const lt = t - c.start;
  if (lt >= c.dur) { const n = nextTransClip(c); return n ? { type: n.trans.type, p: (t - n.start) / transDur(n), out: true } : null; }
  if (c.trans && c.trans.type !== 'none' && lt < transDur(c)) return { type: c.trans.type, p: lt / transDur(c), out: false };
  return null;
}
export function renderFrame(ctx, cw, ch, t) {
  const P = S.project;
  const W = P.w, H = P.h, k = cw / W, u = Math.min(W, H) / 1080;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
  ctx.fillStyle = P.bg; ctx.fillRect(0, 0, cw, ch);
  const out = [];
  const byTrack = new Map();
  for (const c of P.clips) { if (t < c.start || t >= spanEnd(c)) continue; let a = byTrack.get(c.track); if (!a) byTrack.set(c.track, (a = [])); a.push(c); }
  for (let ti = P.tracks.length - 1; ti >= 0; ti--) {
    const tr = P.tracks[ti];
    if (tr.kind !== 'visual' || tr.hidden || skipTracks.has(tr.id)) continue;
    const list = byTrack.get(tr.id); if (!list) continue;
    list.sort((a, b) => a.start - b.start);
    for (const c of list) {
      if (flags.hideCaps && c.cap) continue;
      try { const b = drawClip(ctx, c, t - c.start, W, H, k, u, t); if (b && t < c.start + c.dur) out.push(b); } catch (e) { console.warn(e); }
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
  return out;
}

function drawClip(ctx, c, lt, W, H, k, u, tNow = 0) {
  const tail = lt >= c.dur;
  let w, h, src = null, sw = 0, sh = 0;
  if (c.kind === 'video' && frameSource) {
    const cv = frameSource(c); if (!cv) return null;
    src = cv; sw = cv.width; sh = cv.height;
  } else if (c.kind === 'video') {
    const p = avEl(c); if (!p) return null;
    const el = p.el; if (el.readyState < 2 || !el.videoWidth) return null;
    src = el; sw = el.videoWidth; sh = el.videoHeight;
  } else if (c.kind === 'image') {
    const img = imgFor(c.mediaId); if (!img || !img.complete || !img.naturalWidth) return null;
    src = img; sw = img.naturalWidth; sh = img.naturalHeight;
  } else if (c.kind === 'icon') {
    const url = iconData(c.icon.id, c.icon.color);
    if (!url) { loadIcons([c.icon.id]).then(requestDraw, () => {}); return null; }
    const img = imgUrl(url); if (!img.complete || !img.naturalWidth) return null;
    src = img; sw = img.naturalWidth; sh = img.naturalHeight;
  }
  if (c.kind === 'icon') {
    const s0 = c.icon.size * u, ar = sw / sh;
    w = ar >= 1 ? s0 : s0 * ar; h = ar >= 1 ? s0 / ar : s0;
  } else if (src) {
    const cr = c.crop;
    const cw = sw * (1 - cr.l - cr.r), chh = sh * (1 - cr.t - cr.b);
    if (c.fit === 'stretch') { w = W; h = H; }
    else { const f = c.fit === 'cover' ? Math.max(W / cw, H / chh) : Math.min(W / cw, H / chh); w = cw * f; h = chh * f; }
  } else if (c.kind === 'text') {
    const m = textMetrics(ctx, c, u); w = m.w; h = m.h;
  } else if (c.kind === 'sticker') {
    w = h = c.sticker.size * u;
  } else if (c.kind === 'shape') {
    w = c.shape.w * u; h = c.shape.h * u;
  } else if (c.kind === 'color' || c.kind === 'overlay') {
    w = W; h = H;
  } else return null;

  const a = animState(c, tail ? c.dur : lt, W, H, tail);
  const trn = transOf(c, tNow || (c.start + lt));
  if (trn) applyTransition(a, trn.type, trn.p, trn.out, W, H, lt);
  const cx = c.x * W + a.dx, cy = c.y * H + a.dy;
  const s = c.scale * a.s;
  const rot = c.rot + a.r;
  const alpha = clamp(c.opacity * a.alpha, 0, 1);
  if (alpha <= 0.001) return { id: c.id, cx, cy, w: w * s, h: h * s, rot };
  ctx.save();
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = c.blend || 'source-over';
  ctx.translate(cx, cy);
  ctx.rotate(rot * PI / 180);
  ctx.scale(s * a.sx * (c.flipH ? -1 : 1), s * a.sy * (c.flipV ? -1 : 1));
  if (a.reveal) applyReveal(ctx, a.reveal, w, h);
  const devScale = k * Math.abs(s);

  if (src || c.kind === 'color' || c.kind === 'overlay') {
    const rad = c.radius * u;
    if (c.shadow) {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = c.shadow * u * k * Math.abs(s); ctx.shadowOffsetY = c.shadow * u * k * 0.3 * Math.abs(s);
      ctx.fillStyle = '#000'; ctx.beginPath(); rr(ctx, -w / 2, -h / 2, w, h, rad); ctx.fill();
      ctx.restore();
    }
    if (rad > 0) { ctx.save(); ctx.beginPath(); rr(ctx, -w / 2, -h / 2, w, h, rad); ctx.clip(); }
    if (src) drawSource(ctx, c, src, sw, sh, w, h, a.blur, k, devScale, lt, a.pix);
    else if (c.kind === 'overlay' || c.bg.type === 'proc') {
      const o = c.kind === 'overlay' ? c.ov : c.bg;
      ctx.save(); ctx.translate(-w / 2, -h / 2);
      drawProc(ctx, o.id, w, h, lt, { color: o.color, amount: o.amount, speed: o.speed, seed: o.seed, u });
      ctx.restore();
    } else {
      const B = c.bg;
      let fill = B.c1;
      if (B.type === 'linear') fill = fillFor(ctx, B.c1, B.c2, true, w, h, B.angle + (B.animate ? lt * 40 : 0));
      else if (B.type === 'radial') {
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.hypot(w, h) / 2 * (B.animate ? 0.8 + 0.2 * Math.sin(lt * 2) : 1));
        g.addColorStop(0, B.c1); g.addColorStop(1, B.c2); fill = g;
      }
      if (FILTER_OK && a.blur) ctx.filter = `blur(${a.blur * k}px)`;
      ctx.fillStyle = fill; ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.filter = 'none';
    }
    if (rad > 0) ctx.restore();
    if (c.border) { ctx.lineWidth = c.border * u; ctx.strokeStyle = c.borderColor; ctx.beginPath(); rr(ctx, -w / 2, -h / 2, w, h, rad); ctx.stroke(); }
  } else {
    if (FILTER_OK) {
      const fs = cssFilter(c.filter, a.blur, k);
      if (fs !== 'none') ctx.filter = fs;
    }
    if (c.shadow) { ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = c.shadow * u * k * Math.abs(s); ctx.shadowOffsetY = c.shadow * u * k * 0.3 * Math.abs(s); }
    if (c.kind === 'text') drawText(ctx, c, lt, u, k * Math.abs(s));
    else if (c.kind === 'sticker') {
      ctx.font = `${w * 0.86}px ${EMOJI_FONT}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff';
      ctx.fillText(c.sticker.emoji, 0, w * 0.04);
    } else if (c.kind === 'shape') {
      const Sh = c.shape;
      shapePath(ctx, Sh.type, w, h, lt, c.dur);
      const meta = SHAPE_META[Sh.type];
      if (meta?.line) {
        // 선 모양은 채우지 않고 선으로만 그림
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(2, Sh.strokeW || 14) * u; ctx.strokeStyle = fillFor(ctx, Sh.fill, Sh.fill2, Sh.grad, w, h, 0);
        if (meta.dash) ctx.setLineDash(meta.dash.map(d => d * u * (Sh.strokeW ? Sh.strokeW / 14 : 1)));
        ctx.stroke(); ctx.setLineDash([]);
      } else {
        ctx.fillStyle = fillFor(ctx, Sh.fill, Sh.fill2, Sh.grad, w, h, 0);
        ctx.fill('evenodd');
      }
      if (Sh.strokeW && !meta?.line) {
        ctx.shadowColor = 'transparent';
        ctx.lineWidth = Sh.strokeW * u; ctx.strokeStyle = Sh.stroke; ctx.lineJoin = 'round';
        if (Sh.type === 'progress') shapePath(ctx, 'rect', w, h);
        ctx.stroke();
      }
    }
    ctx.filter = 'none';
  }
  if (a.tint && a.tint.a > 0.005) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = alpha * Math.min(1, a.tint.a); ctx.fillStyle = a.tint.c; ctx.fillRect(-w / 2, -h / 2, w, h); }
  ctx.restore();
  return { id: c.id, cx, cy, w: Math.abs(w * s), h: Math.abs(h * s), rot };
}

// 필터·효과 썸네일용 샘플 풍경 (실제 엔진으로 같은 방식으로 처리해서 정확해요)
let sampleCv = null;
function sampleScene() {
  if (sampleCv) return sampleCv;
  const c = document.createElement('canvas'); c.width = 192; c.height = 120; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 120); g.addColorStop(0, '#5aa9ff'); g.addColorStop(0.55, '#ffe0b8'); g.addColorStop(1, '#ffb48a'); x.fillStyle = g; x.fillRect(0, 0, 192, 120);
  x.fillStyle = '#fff2b0'; x.beginPath(); x.arc(150, 30, 15, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#7f8fb3'; x.beginPath(); x.moveTo(0, 85); x.lineTo(45, 40); x.lineTo(85, 80); x.lineTo(120, 50); x.lineTo(192, 88); x.lineTo(192, 120); x.lineTo(0, 120); x.fill();
  x.fillStyle = '#4c5a78'; x.beginPath(); x.moveTo(0, 100); x.lineTo(60, 62); x.lineTo(110, 98); x.lineTo(192, 78); x.lineTo(192, 120); x.lineTo(0, 120); x.fill();
  x.fillStyle = '#58a24a'; x.fillRect(0, 98, 192, 22);
  x.fillStyle = '#ebe3d4'; x.fillRect(28, 82, 34, 24); x.fillStyle = '#d9533a'; x.beginPath(); x.moveTo(22, 82); x.lineTo(45, 62); x.lineTo(68, 82); x.fill(); x.fillStyle = '#3a2a22'; x.fillRect(40, 92, 9, 14);
  x.fillStyle = '#f3c9a5'; x.beginPath(); x.arc(124, 88, 11, 0, Math.PI * 2); x.fill(); x.fillStyle = '#2b2b2b'; x.fillRect(119, 85, 2, 3); x.fillRect(127, 85, 2, 3); x.fillStyle = '#3a2a22'; x.beginPath(); x.arc(124, 80, 11, Math.PI, 0); x.fill();
  [[84, 108, '#ff6ac1'], [96, 112, '#ffe14d'], [100, 106, '#ffffff'], [160, 108, '#ff6ac1'], [172, 112, '#ffe14d']].forEach(([px, py, col]) => { x.fillStyle = col; x.beginPath(); x.arc(px, py, 3, 0, Math.PI * 2); x.fill(); });
  sampleCv = c; return c;
}
export function drawFilterSample(cv, f, fx = 'none') {
  const x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height); x.save(); x.translate(cv.width / 2, cv.height / 2);
  const fake = { crop: { l: 0, r: 0, t: 0, b: 0 }, filter: f, fx, chroma: { on: false, color: '#00ff00', tol: 0.35 } };
  drawSource(x, fake, sampleScene(), 192, 120, cv.width, cv.height, 0, 0.12, 1, 0.5, 0);
  x.restore();
}

// 템플릿 미리보기 등에서 아이콘을 먼저 받아 두기
export async function preloadIcons(list) {
  if (!list.length) return;
  try { await loadIcons([...new Set(list.map(x => x.id))]); } catch { return; }
  await Promise.all(list.map(x => { const u = iconData(x.id, x.color); return u ? imgUrl(u).decode().catch(() => {}) : null; }));
}

// 내보내기 전에 사진·아이콘을 모두 읽어 둠 (안 그러면 빠르게 그리는 앞쪽 프레임에서 사진이 빠질 수 있어요)
export async function preloadAllImages() {
  const P = S.project; if (!P) return;
  const tasks = [];
  for (const c of P.clips) {
    if (c.kind === 'image') { const im = imgFor(c.mediaId); if (im && !(im.complete && im.naturalWidth)) tasks.push(im.decode().catch(() => new Promise(r => { im.onload = r; im.onerror = r; setTimeout(r, 6000); }))); }
  }
  await Promise.all(tasks);
  await preloadIcons(P.clips.filter(c => c.kind === 'icon').map(c => c.icon));
}
