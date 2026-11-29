// 상태, 이벤트, 되돌리기, 저장(IndexedDB), 프로젝트·클립 모델
import { uid, clamp } from './ui.js';

export const S = {
  project: null,
  media: new Map(),     // id -> {id,name,type,blob,url,duration,w,h,thumbs,wave}
  sel: null,            // 선택된 클립 id
  time: 0,
  playing: false,
  zoom: 60,             // 초당 픽셀
  snap: true,
  exporting: false,
  clipboard: null,
};

const L = {};
export const on = (e, f) => (L[e] ??= []).push(f);
export const emit = (e, d) => (L[e] || []).forEach(f => f(d));
export const clearListeners = () => { for (const k in L) delete L[k]; };

// ---------- 되돌리기 ----------
let past = [], future = [];
export function resetHistory() { past = [JSON.stringify(S.project)]; future = []; emit('history'); }
export function commit() {
  const s = JSON.stringify(S.project);
  if (past[past.length - 1] === s) return;
  past.push(s); if (past.length > 150) past.shift();
  future = [];
  scheduleSave();
  emit('change');
}
export const canUndo = () => past.length > 1;
export const canRedo = () => future.length > 0;
export function undo() {
  if (past.length < 2) return;
  future.push(past.pop());
  S.project = JSON.parse(past[past.length - 1]);
  afterRestore();
}
export function redo() {
  if (!future.length) return;
  const s = future.pop(); past.push(s);
  S.project = JSON.parse(s);
  afterRestore();
}
function afterRestore() {
  if (S.sel && !clipById(S.sel)) S.sel = null;
  scheduleSave();
  emit('change'); emit('history'); emit('select');
}

// ---------- IndexedDB ----------
let dbp;
function openDB() {
  dbp ??= new Promise((res, rej) => {
    const r = indexedDB.open('cutflow', 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      d.createObjectStore('projects', { keyPath: 'id' });
      const m = d.createObjectStore('media', { keyPath: 'id' });
      m.createIndex('pid', 'projectId');
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
function req(r) { return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
export const db = {
  async put(store, v) { const d = await openDB(); return req(d.transaction(store, 'readwrite').objectStore(store).put(v)); },
  async get(store, k) { const d = await openDB(); return req(d.transaction(store).objectStore(store).get(k)); },
  async del(store, k) { const d = await openDB(); return req(d.transaction(store, 'readwrite').objectStore(store).delete(k)); },
  async all(store) { const d = await openDB(); return req(d.transaction(store).objectStore(store).getAll()); },
  async byProject(pid) { const d = await openDB(); return req(d.transaction('media').objectStore('media').index('pid').getAll(pid)); },
};

let saveTimer = null;
export let thumbProvider = null;
export const setThumbProvider = f => (thumbProvider = f);
export function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 600);
}
export async function saveNow() {
  clearTimeout(saveTimer);
  const P = S.project; if (!P) return;
  P.updated = Date.now();
  try { P.thumb = thumbProvider?.() || P.thumb; } catch {}
  // 다른 기기에서 원본 파일을 다시 연결할 수 있도록 쓰는 미디어 정보를 함께 기록
  const info = { ...(P.mediaInfo || {}) };
  for (const c of P.clips) {
    const m = c.mediaId && S.media.get(c.mediaId);
    if (m) info[m.id] = m.remote ? { name: m.name, type: m.type, remote: m.remote, poster: m.poster, duration: m.duration, w: m.w, h: m.h, credit: m.credit, kind: m.kind, added: m.added }
      : { name: m.name, type: m.type, duration: m.duration, size: m.blob?.size || 0, kind: m.kind || null };
  }
  const used = new Set(P.clips.map(c => c.mediaId).filter(Boolean));
  for (const k of Object.keys(info)) if (!used.has(k) && !info[k].remote) delete info[k];
  P.mediaInfo = info;
  const copy = JSON.parse(JSON.stringify(P));
  try { await db.put('projects', copy); emit('saved'); } catch (e) { console.warn('저장 실패', e); }
  saveHook?.(copy);
}
let saveHook = null;
export const setSaveHook = f => (saveHook = f);

// ---------- 모델 ----------
export const RATIOS = {
  '16:9': { w: 1920, h: 1080, label: '가로 16:9', hint: '유튜브 · 발표' },
  '9:16': { w: 1080, h: 1920, label: '세로 9:16', hint: '쇼츠 · 릴스 · 틱톡' },
  '1:1': { w: 1080, h: 1080, label: '정사각 1:1', hint: '인스타 피드' },
  '4:5': { w: 1080, h: 1350, label: '세로 4:5', hint: '인스타 세로' },
  '4:3': { w: 1440, h: 1080, label: '클래식 4:3', hint: '옛날 TV 느낌' },
  '21:9': { w: 2520, h: 1080, label: '시네마 21:9', hint: '영화 같은 화면' },
};

export function newProject(ratio = '16:9') {
  const r = RATIOS[ratio];
  return {
    id: uid(), name: '제목 없는 동영상', ratio, w: r.w, h: r.h, bg: '#000000',
    created: Date.now(), updated: Date.now(), thumb: null,
    tracks: [
      { id: uid(), kind: 'visual', name: '텍스트·스티커' },
      { id: uid(), kind: 'visual', name: '영상', main: true },
      { id: uid(), kind: 'audio', name: '음악·소리' },
    ],
    clips: [],
  };
}

export const defFilter = () => ({ brightness: 100, contrast: 100, saturate: 100, hue: 0, blur: 0, grayscale: 0, sepia: 0, invert: 0, temp: 0, vignette: 0, tint: 0, tintColor: '#ff8800', fade: 0, grain: 0 });

export function makeClip(kind, extra = {}) {
  const c = {
    id: uid(), kind, track: null, start: 0, dur: 5, in: 0, speed: 1,
    volume: 1, fadeIn: 0, fadeOut: 0, muted: false,
    x: 0.5, y: 0.5, scale: 1, rot: 0, opacity: 1, flipH: false, flipV: false,
    fit: 'contain', crop: { l: 0, t: 0, r: 0, b: 0 }, radius: 0, border: 0, borderColor: '#ffffff', shadow: 0,
    blend: 'source-over', filter: defFilter(), preset: 'none',
    trans: null, fx: 'none', animIn: 'none', animOut: 'none', animInDur: 0.5, animOutDur: 0.5, loop: 'none', kb: 'none',
    chroma: { on: false, color: '#00ff00', tol: 0.35 },
    name: '',
  };
  if (kind === 'text') c.text = defText();
  if (kind === 'sticker') c.sticker = { emoji: '⭐', size: 260 };
  if (kind === 'icon') c.icon = { id: 'fluent-emoji:star', color: null, size: 360 };
  if (kind === 'shape') c.shape = { type: 'rect', fill: '#7c5cff', fill2: '#22d3ee', grad: false, stroke: '#ffffff', strokeW: 0, w: 400, h: 400 };
  if (kind === 'color') c.bg = { type: 'solid', c1: '#7c5cff', c2: '#22d3ee', angle: 45, animate: false };
  if (kind === 'overlay') c.ov = { id: 'confetti', color: null, amount: 1, speed: 1, seed: 0 };
  return deepMerge(c, extra);
}
export const defText = () => ({
  content: '텍스트를 입력하세요', font: 'Noto Sans KR', size: 90, color: '#ffffff', bold: true, italic: false,
  align: 'center', spacing: 0, lineH: 1.2, stroke: 0, strokeColor: '#000000', shadow: 0, shadowColor: '#000000',
  bg: false, bgColor: '#000000', bgAlpha: 0.6, bgPad: 24, bgRadius: 16, anim: 'none', upper: false,
});

export function deepMerge(a, b) {
  for (const [k, v] of Object.entries(b || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object') deepMerge(a[k], v);
    else a[k] = v;
  }
  return a;
}

// ---------- 조회 도우미 ----------
export const clipById = id => S.project?.clips.find(c => c.id === id);
export const trackById = id => S.project?.tracks.find(t => t.id === id);
export const selClip = () => clipById(S.sel);
export const isAV = c => c.kind === 'video' || c.kind === 'audio';
export const isVisual = c => c.kind !== 'audio';
export function projDur() {
  let d = 0;
  for (const c of S.project?.clips || []) d = Math.max(d, c.start + c.dur);
  return d;
}
// 다음 클립이 바로 이어 붙어 있고 전환 효과가 있으면, 앞 클립은 그 시간만큼 더 보임 (전환이 겹쳐 보이도록)
export function nextTransClip(c) {
  const P = S.project; if (!P || !c.track) return null;
  for (const x of P.clips) if (x.track === c.track && x.id !== c.id && x.trans && x.trans.type !== 'none' && Math.abs(x.start - (c.start + c.dur)) < 0.02) return x;
  return null;
}
export const transDur = x => Math.max(0.05, Math.min(x.trans.dur, x.dur));
export function tailOf(c) { const n = nextTransClip(c); return n ? Math.min(transDur(n), c.dur * 4) : 0; }
export const spanEnd = c => c.start + c.dur + tailOf(c);
export const clipsOn = tid => S.project.clips.filter(c => c.track === tid).sort((a, b) => a.start - b.start);
export function mediaDur(c) { const m = S.media.get(c.mediaId); return m ? m.duration : Infinity; }

export function overlaps(tid, start, end, ignoreId) {
  return S.project.clips.some(c => c.track === tid && c.id !== ignoreId && start < c.start + c.dur - 1e-4 && end > c.start + 1e-4);
}
export function isFree(tid, start, dur, ignoreId) { return !overlaps(tid, start, start + dur, ignoreId); }

export function addTrack(kind, where = 'top') {
  const P = S.project;
  const t = { id: uid(), kind, name: kind === 'audio' ? '오디오' : '영상·이미지' };
  if (kind === 'audio') P.tracks.push(t);
  else if (where === 'top') P.tracks.unshift(t);
  else {
    // 아래쪽: 첫 오디오 트랙 바로 위
    const i = P.tracks.findIndex(x => x.kind === 'audio');
    P.tracks.splice(i < 0 ? P.tracks.length : i, 0, t);
  }
  return t;
}

// 클립을 알맞은 트랙/시간에 놓기
export function placeClip(c, opt = {}) {
  const P = S.project;
  const want = c.kind === 'audio' ? 'audio' : 'visual';
  if (opt.track) {
    const t = trackById(opt.track);
    if (t && t.kind === want) {
      c.track = t.id; c.start = Math.max(0, opt.time ?? c.start);
      if (isFree(t.id, c.start, c.dur, c.id)) { P.clips.push(c); return c; }
    }
  }
  const time = Math.max(0, opt.time ?? S.time);
  if (opt.mode === 'append') {
    let main = P.tracks.find(t => t.main && t.kind === 'visual') || P.tracks.find(t => t.kind === want);
    if (want === 'audio') main = P.tracks.find(t => t.kind === 'audio');
    if (!main) main = addTrack(want);
    const end = clipsOn(main.id).reduce((m, x) => Math.max(m, x.start + x.dur), 0);
    c.track = main.id; c.start = end; P.clips.push(c); return c;
  }
  if (opt.mode === 'bottom') {
    // 배경은 항상 맨 아래 영상 트랙에. 비어 있지 않으면 그 아래에 새 트랙을 만듦
    const low = [...P.tracks].reverse().find(t => t.kind === want);
    const t = low && isFree(low.id, time, c.dur) ? low : addTrack(want, 'bottom');
    c.track = t.id; c.start = time; P.clips.push(c); return c;
  }
  if (opt.mode === 'newtop') {
    const t = addTrack(want, 'top');
    c.track = t.id; c.start = time; P.clips.push(c); return c;
  }
  const order = P.tracks;
  for (const t of order) {
    if (t.kind !== want) continue;
    if (opt.mode === 'overlay' && t.main) continue;
    if (isFree(t.id, time, c.dur)) { c.track = t.id; c.start = time; P.clips.push(c); return c; }
  }
  const t = addTrack(want, opt.mode === 'bottom' ? 'bottom' : 'top');
  c.track = t.id; c.start = time; P.clips.push(c);
  return c;
}

export function select(id) {
  if (S.sel === id) return;
  S.sel = id; emit('select');
}

export function splitClip(c, t = S.time) {
  if (!c || t <= c.start + 0.05 || t >= c.start + c.dur - 0.05) return null;
  const left = t - c.start;
  const b = JSON.parse(JSON.stringify(c));
  b.id = uid();
  b.start = t; b.dur = c.dur - left; b.in = c.in + left * c.speed;
  c.dur = left;
  b.animIn = 'none'; c.animOut = 'none';
  b.fadeIn = 0; c.fadeOut = 0;
  S.project.clips.push(b);
  return b;
}

export function setSpeed(c, sp) {
  sp = clamp(sp, 0.1, 8);
  const srcLen = c.dur * c.speed;
  c.speed = sp;
  let nd = srcLen / sp;
  const next = clipsOn(c.track).find(x => x.start >= c.start + 1e-4 && x.id !== c.id);
  if (next && c.start + nd > next.start) nd = next.start - c.start;
  c.dur = Math.max(0.1, nd);
}
