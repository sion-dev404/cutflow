// 재생 엔진: 프레임 그리기, 미디어 동기화, 오디오 그래프
import { S, emit, trackById, projDur, isAV } from './store.js';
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

function animState(c, lt, W, H) {
  const r = { dx: 0, dy: 0, s: 1, sx: 1, r: 0, alpha: 1, blur: 0, reveal: null };
  const apply = (type, p) => {
    p = clamp(p, 0, 1); const e = ease(p);
    switch (type) {
      case 'fade': r.alpha *= p; break;
      case 'slideL': r.dx += -(1 - e) * W; break;
      case 'slideR': r.dx += (1 - e) * W; break;
      case 'slideU': r.dy += -(1 - e) * H; break;
      case 'slideD': r.dy += (1 - e) * H; break;
      case 'riseFade': r.dy += (1 - e) * H * 0.08; r.alpha *= p; break;
      case 'zoomIn': r.s *= 0.3 + 0.7 * e; r.alpha *= p; break;
      case 'zoomOut': r.s *= 1 + (1 - e) * 0.8; r.alpha *= p; break;
      case 'pop': r.s *= Math.max(0, back(p)); break;
      case 'bounce': r.dy += -(1 - bounce(p)) * H * 0.6; break;
      case 'spin': r.r += -(1 - e) * 360; r.s *= Math.max(0.01, e); break;
      case 'flip': r.sx *= Math.max(0.01, e); break;
      case 'blur': r.blur += (1 - p) * 40; r.alpha *= p; break;
      case 'wipeL': case 'wipeR': case 'wipeU': case 'wipeD': case 'circle': case 'diamond':
        r.reveal = { type, p: e }; break;
    }
  };
  if (c.animIn !== 'none' && c.animInDur > 0 && lt < c.animInDur) apply(c.animIn, lt / c.animInDur);
  if (c.animOut !== 'none' && c.animOutDur > 0 && lt > c.dur - c.animOutDur) apply(c.animOut, (c.dur - lt) / c.animOutDur);
  const u = Math.min(W, H);
  switch (c.loop) {
    case 'pulse': r.s *= 1 + 0.06 * Math.sin(lt * 2 * PI); break;
    case 'float': r.dy += Math.sin(lt * PI) * u * 0.025; break;
    case 'spin': r.r += lt * 90; break;
    case 'shake': r.dx += Math.sin(lt * 47) * u * 0.008; r.dy += Math.cos(lt * 39) * u * 0.006; break;
    case 'swing': r.r += Math.sin(lt * 2 * PI * 0.6) * 10; break;
    case 'blink': r.alpha *= 0.55 + 0.45 * Math.cos(lt * 2 * PI); break;
    case 'heart': { const q = (lt % 1); r.s *= 1 + (q < 0.15 ? q / 0.15 : q < 0.3 ? (0.3 - q) / 0.15 : 0) * 0.12; break; }
  }
  if (c.kb !== 'none' && c.dur > 0) {
    const q = clamp(lt / c.dur, 0, 1);
    switch (c.kb) {
      case 'zoomIn': r.s *= 1 + 0.25 * q; break;
      case 'zoomOut': r.s *= 1.25 - 0.25 * q; break;
      case 'panL': r.s *= 1.2; r.dx += (0.5 - q) * W * 0.16; break;
      case 'panR': r.s *= 1.2; r.dx += (q - 0.5) * W * 0.16; break;
      case 'panU': r.s *= 1.2; r.dy += (0.5 - q) * H * 0.16; break;
      case 'panD': r.s *= 1.2; r.dy += (q - 0.5) * H * 0.16; break;
    }
  }
  return r;
}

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
export const FX = [['none', '없음'], ['grain', '필름 노이즈'], ['vhs', 'VHS'], ['glitch', '글리치'], ['rgb', 'RGB 분리'], ['scan', '주사선'], ['pixelate', '모자이크'],
  ['leak', '빛 번짐'], ['glow', '은은한 빛'], ['dream', '꿈결'], ['mirror', '거울'], ['shake', '카메라 흔들림'], ['flash', '플래시'], ['duo', '듀오톤']];
function tinted(w, h, color) {
  const L = baseCv;
  if (fxTmp.width !== w || fxTmp.height !== h) { fxTmp.width = w; fxTmp.height = h; }
  fxCtx.globalCompositeOperation = 'source-over'; fxCtx.globalAlpha = 1;
  fxCtx.clearRect(0, 0, w, h); fxCtx.drawImage(L, 0, 0);
  if (color) { fxCtx.globalCompositeOperation = 'multiply'; fxCtx.fillStyle = color; fxCtx.fillRect(0, 0, w, h); fxCtx.globalCompositeOperation = 'destination-in'; fxCtx.drawImage(L, 0, 0); fxCtx.globalCompositeOperation = 'source-over'; }
  return fxTmp;
}
function applyFx(lx, L, w, h, fx, lt) {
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

function drawSource(ctx, c, src, sw, sh, w, h, extraBlur, k, devScale, lt = 0) {
  const cr = c.crop;
  const sx = sw * cr.l, sy = sh * cr.t, sW = Math.max(1, sw * (1 - cr.l - cr.r)), sH = Math.max(1, sh * (1 - cr.t - cr.b));
  const f = c.filter;
  const fx = c.fx && c.fx !== 'none' ? c.fx : null;
  const needLayer = fx || c.chroma.on || f.temp || f.vignette || (!FILTER_OK && hasColorFilter(f));
  if (!needLayer) {
    if (FILTER_OK) ctx.filter = cssFilter(f, extraBlur, k);
    ctx.drawImage(src, sx, sy, sW, sH, -w / 2, -h / 2, w, h);
    ctx.filter = 'none';
    return;
  }
  const px = c.chroma.on || (!FILTER_OK && hasColorFilter(f));
  const cap = px ? 960 : 1920;
  let lw = Math.max(2, Math.round(Math.abs(w * devScale))), lh = Math.max(2, Math.round(Math.abs(h * devScale)));
  const sc = Math.min(1, cap / Math.max(lw, lh)); lw = Math.round(lw * sc); lh = Math.round(lh * sc);
  const L = px ? layers[1] : layers[0];
  if (L.width !== lw || L.height !== lh) { L.width = lw; L.height = lh; }
  const lx = px ? pixCtx : L.getContext('2d');
  lx.globalCompositeOperation = 'source-over';
  lx.clearRect(0, 0, lw, lh);
  if (FILTER_OK) lx.filter = cssFilter(f, 0, 1, false);
  if (fx === 'pixelate') {
    const q = Math.max(8, Math.round(Math.max(lw, lh) / 48));
    const pw = Math.max(1, Math.round(lw / q)), ph = Math.max(1, Math.round(lh / q));
    if (tiny.width !== pw || tiny.height !== ph) { tiny.width = pw; tiny.height = ph; }
    tinyCtx.clearRect(0, 0, pw, ph);
    tinyCtx.drawImage(src, sx, sy, sW, sH, 0, 0, pw, ph);
    lx.imageSmoothingEnabled = false; lx.drawImage(tiny, 0, 0, lw, lh); lx.imageSmoothingEnabled = true;
  } else lx.drawImage(src, sx, sy, sW, sH, 0, 0, lw, lh);
  lx.filter = 'none';
  if (px) pixelOps(lx, lw, lh, c);
  if (fx) applyFx(lx, L, lw, lh, fx, lt);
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
  if (T.shadow) { ctx.shadowColor = T.shadowColor; ctx.shadowBlur = T.shadow * u * k; ctx.shadowOffsetY = T.shadow * u * k * 0.25; }
  // 글자 단위 애니메이션
  const total = lines.reduce((a, l) => a + [...l].length, 0);
  const typeDur = Math.min(2.5, Math.max(0.4, c.dur * 0.6));
  let shown = Infinity;
  if (T.anim === 'typewriter') shown = Math.floor(total * clamp(lt / typeDur, 0, 1));
  let wordsShown = Infinity, wordP = 1;
  if (T.anim === 'words') {
    const nWords = lines.reduce((a, l) => a + l.split(' ').length, 0);
    const per = typeDur / Math.max(1, nWords);
    wordsShown = Math.floor(lt / per); wordP = clamp((lt - wordsShown * per) / per, 0, 1);
  }
  const perChar = T.anim !== 'none' || sp !== 0;
  let ci = 0, wi = 0;
  lines.forEach((line, li) => {
    const y = -th / 2 + lh * (li + 0.5);
    const lw = widths[li];
    let x0 = T.align === 'left' ? -tw / 2 : T.align === 'right' ? tw / 2 - lw : -lw / 2;
    if (!perChar) {
      ctx.textAlign = 'left';
      if (T.stroke) { ctx.lineWidth = T.stroke * u * 2; ctx.strokeStyle = T.strokeColor; ctx.strokeText(line, x0, y); }
      ctx.fillStyle = T.color; ctx.fillText(line, x0, y);
      return;
    }
    ctx.textAlign = 'left';
    const chars = [...line];
    let x = x0;
    chars.forEach((ch, i) => {
      const cw = ctx.measureText(ch).width;
      if (ch === ' ') wi++;
      let a = 1, dy = 0, color = T.color, s = 1;
      if (ci >= shown) a = 0;
      if (T.anim === 'words') { if (wi > wordsShown) a = 0; else if (wi === wordsShown) { a = wordP; dy = (1 - ease(wordP)) * px * 0.4; } }
      if (T.anim === 'wave') dy = Math.sin(lt * 6 - ci * 0.5) * px * 0.15;
      if (T.anim === 'rainbow') color = `hsl(${(ci * 25 + lt * 120) % 360},90%,60%)`;
      if (T.anim === 'jelly') s = 1 + Math.sin(lt * 8 - ci * 0.6) * 0.12;
      if (T.anim === 'glow') { ctx.shadowColor = T.color; ctx.shadowBlur = (10 + 10 * Math.sin(lt * 4)) * u * k; }
      if (a > 0 && ch !== ' ') {
        ctx.save();
        ctx.globalAlpha *= a;
        ctx.translate(x + cw / 2, y + dy);
        if (s !== 1) ctx.scale(s, s);
        if (T.stroke) { ctx.lineWidth = T.stroke * u * 2; ctx.strokeStyle = T.strokeColor; ctx.strokeText(ch, -cw / 2, 0); }
        ctx.fillStyle = color; ctx.fillText(ch, -cw / 2, 0);
        ctx.restore();
      }
      x += cw + sp; ci++;
    });
    wi++;
  });
  if (T.anim === 'typewriter' && shown < total && Math.floor(lt * 2.5) % 2 === 0) {
    // 깜빡이는 커서는 생략하고 자연스럽게 보이도록 둠
  }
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

export function shapePath(ctx, type, w, h, lt = 0, dur = 1) {
  const x = -w / 2, y = -h / 2;
  ctx.beginPath();
  switch (type) {
    case 'rect': ctx.rect(x, y, w, h); break;
    case 'round': rr(ctx, x, y, w, h, Math.min(w, h) * 0.18); break;
    case 'circle': ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, PI * 2); break;
    case 'ring': ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, PI * 2); ctx.ellipse(0, 0, w * 0.34, h * 0.34, 0, PI * 2, 0, true); break;
    case 'triangle': ctx.moveTo(0, y); ctx.lineTo(w / 2, h / 2); ctx.lineTo(x, h / 2); ctx.closePath(); break;
    case 'diamond': ctx.moveTo(0, y); ctx.lineTo(w / 2, 0); ctx.lineTo(0, h / 2); ctx.lineTo(x, 0); ctx.closePath(); break;
    case 'hexagon': for (let i = 0; i < 6; i++) { const a = PI / 3 * i; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * w / 2, Math.sin(a) * h / 2); } ctx.closePath(); break;
    case 'star': for (let i = 0; i < 10; i++) { const a = -PI / 2 + PI / 5 * i, r = i % 2 ? 0.42 : 1; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * w / 2 * r, Math.sin(a) * h / 2 * r); } ctx.closePath(); break;
    case 'heart':
      ctx.moveTo(0, h * 0.35);
      ctx.bezierCurveTo(-w * 0.55, -h * 0.05, -w * 0.3, -h * 0.55, 0, -h * 0.22);
      ctx.bezierCurveTo(w * 0.3, -h * 0.55, w * 0.55, -h * 0.05, 0, h * 0.35);
      ctx.closePath(); break;
    case 'arrow':
      ctx.moveTo(x, -h * 0.15); ctx.lineTo(w * 0.15, -h * 0.15); ctx.lineTo(w * 0.15, y); ctx.lineTo(w / 2, 0);
      ctx.lineTo(w * 0.15, h / 2); ctx.lineTo(w * 0.15, h * 0.15); ctx.lineTo(x, h * 0.15); ctx.closePath(); break;
    case 'line': ctx.rect(x, -Math.max(2, h * 0.04), w, Math.max(4, h * 0.08)); break;
    case 'bubble':
      rr(ctx, x, y, w, h * 0.78, Math.min(w, h) * 0.15);
      ctx.moveTo(x + w * 0.2, y + h * 0.75); ctx.lineTo(x + w * 0.14, h / 2); ctx.lineTo(x + w * 0.38, y + h * 0.75); ctx.closePath(); break;
    case 'progress': ctx.rect(x, y, w * clamp(lt / Math.max(0.01, dur), 0, 1), h); break;
    case 'frame': ctx.rect(x, y, w, h); ctx.rect(x + w * 0.05, y + h * 0.05, w * 0.9, h * 0.9); break;
    case 'plus': ctx.rect(x, -h * 0.15, w, h * 0.3); ctx.rect(-w * 0.15, y, w * 0.3, h); break;
    default: ctx.rect(x, y, w, h);
  }
}

function fillFor(ctx, a, b, grad, w, h, angle = 0) {
  if (!grad) return a;
  const r = angle * PI / 180, L = Math.hypot(w, h) / 2;
  const g = ctx.createLinearGradient(-Math.cos(r) * L, -Math.sin(r) * L, Math.cos(r) * L, Math.sin(r) * L);
  g.addColorStop(0, a); g.addColorStop(1, b);
  return g;
}

function applyReveal(ctx, rv, w, h) {
  const p = rv.p, x = -w / 2, y = -h / 2;
  ctx.beginPath();
  switch (rv.type) {
    case 'wipeL': ctx.rect(x, y, w * p, h); break;
    case 'wipeR': ctx.rect(x + w * (1 - p), y, w * p, h); break;
    case 'wipeU': ctx.rect(x, y + h * (1 - p), w, h * p); break;
    case 'wipeD': ctx.rect(x, y, w, h * p); break;
    case 'circle': ctx.arc(0, 0, Math.max(0.01, p * Math.hypot(w, h) / 2), 0, PI * 2); break;
    case 'diamond': { const d = p * (Math.abs(w) + Math.abs(h)) / 2; ctx.moveTo(0, -d); ctx.lineTo(d, 0); ctx.lineTo(0, d); ctx.lineTo(-d, 0); ctx.closePath(); break; }
  }
  ctx.clip();
}

// 빠른 내보내기 때 동영상 프레임을 직접 공급하는 함수 (없으면 재생용 video 요소 사용)
let frameSource = null;
export function setFrameSource(f) { frameSource = f; }
export const skipTracks = new Set();
export const flags = { hideCaps: false };
export function renderFrame(ctx, cw, ch, t) {
  const P = S.project;
  const W = P.w, H = P.h, k = cw / W, u = Math.min(W, H) / 1080;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
  ctx.fillStyle = P.bg; ctx.fillRect(0, 0, cw, ch);
  const out = [];
  for (let ti = P.tracks.length - 1; ti >= 0; ti--) {
    const tr = P.tracks[ti];
    if (tr.kind !== 'visual' || tr.hidden || skipTracks.has(tr.id)) continue;
    for (const c of P.clips) {
      if (c.track !== tr.id || t < c.start || t >= c.start + c.dur) continue;
      if (flags.hideCaps && c.cap) continue;
      try { const b = drawClip(ctx, c, t - c.start, W, H, k, u); if (b) out.push(b); } catch (e) { console.warn(e); }
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
  return out;
}

function drawClip(ctx, c, lt, W, H, k, u) {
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
  } else if (c.kind === 'color') {
    w = W; h = H;
  } else return null;

  const a = animState(c, lt, W, H);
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
  ctx.scale(s * a.sx * (c.flipH ? -1 : 1), s * (c.flipV ? -1 : 1));
  if (a.reveal) applyReveal(ctx, a.reveal, w, h);
  const devScale = k * Math.abs(s);

  if (src || c.kind === 'color') {
    const rad = c.radius * u;
    if (c.shadow) {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = c.shadow * u * k * Math.abs(s); ctx.shadowOffsetY = c.shadow * u * k * 0.3 * Math.abs(s);
      ctx.fillStyle = '#000'; ctx.beginPath(); rr(ctx, -w / 2, -h / 2, w, h, rad); ctx.fill();
      ctx.restore();
    }
    if (rad > 0) { ctx.save(); ctx.beginPath(); rr(ctx, -w / 2, -h / 2, w, h, rad); ctx.clip(); }
    if (src) drawSource(ctx, c, src, sw, sh, w, h, a.blur, k, devScale, lt);
    else {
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
      ctx.fillStyle = fillFor(ctx, Sh.fill, Sh.fill2, Sh.grad, w, h, 0);
      ctx.fill('evenodd');
      if (Sh.strokeW) {
        ctx.shadowColor = 'transparent';
        ctx.lineWidth = Sh.strokeW * u; ctx.strokeStyle = Sh.stroke; ctx.lineJoin = 'round';
        if (Sh.type === 'progress') shapePath(ctx, 'rect', w, h);
        ctx.stroke();
      }
    }
    ctx.filter = 'none';
  }
  ctx.restore();
  return { id: c.id, cx, cy, w: Math.abs(w * s), h: Math.abs(h * s), rot };
}
