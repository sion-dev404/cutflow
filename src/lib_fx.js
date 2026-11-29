// 왼쪽 자료실의 "전환", "오버레이", "배경" 탭 — 모든 항목이 실제로 움직이는 미리보기를 가짐
import { S, makeClip, commit, select, selClip } from './store.js';
import { renderFrame } from './engine.js';
import { TRANSITIONS } from './motion.js';
import { OVERLAYS, BACKGROUNDS, drawProc } from './procedural.js';
import { addElement } from './actions.js';
import { h, toast } from './ui.js';
import { icon } from './icons.js';

// ---------- 미리보기 그리기 (진짜 엔진으로 그림) ----------
function withProject(P, fn) { const real = S.project; S.project = P; try { fn(); } finally { S.project = real; } }
function fakeProject(clips, bg = '#14131b') {
  const real = S.project;
  return { w: real?.w || 1920, h: real?.h || 1080, bg, tracks: [{ id: 't', kind: 'visual' }], clips: clips.map(c => ({ ...c, track: 't' })) };
}
export function drawTransitionThumb(cv, type, p) {
  const A = makeClip('color', { start: 0, dur: 1, bg: { type: 'proc', id: 'stripes', color: '#4b5bff', amount: 1, speed: 0, seed: 0 } });
  const B = makeClip('color', { start: 1, dur: 2, bg: { type: 'proc', id: 'dotsBg', color: '#ff7a59', amount: 1, speed: 0, seed: 0 }, trans: { type, dur: 1 } });
  withProject(fakeProject([A, B]), () => renderFrame(cv.getContext('2d'), cv.width, cv.height, 1 + Math.min(0.999, p)));
}
const SCENE = ['#2b2a3a', '#46405e'];
export function drawProcThumb(cv, id, kind, t) {
  const x = cv.getContext('2d');
  if (kind === 'overlay') {
    const g = x.createLinearGradient(0, 0, cv.width, cv.height); g.addColorStop(0, SCENE[0]); g.addColorStop(1, SCENE[1]);
    x.fillStyle = g; x.fillRect(0, 0, cv.width, cv.height);
    // 겹쳐 보이는 느낌을 위해 단순한 풍경을 깔아 둠
    x.fillStyle = 'rgba(255,255,255,0.08)'; x.beginPath(); x.moveTo(0, cv.height); x.lineTo(cv.width * 0.3, cv.height * 0.55); x.lineTo(cv.width * 0.55, cv.height * 0.8); x.lineTo(cv.width * 0.8, cv.height * 0.45); x.lineTo(cv.width, cv.height); x.fill();
  }
  const real = S.project, W = real?.w || 1920, H = real?.h || 1080;
  x.save(); x.scale(cv.width / W, cv.height / H);
  drawProc(x, id, W, H, t, { amount: 1, speed: 1, seed: 0, u: Math.min(W, H) / 1080 });
  x.restore();
}

// 마우스를 올리면 움직이는 썸네일
function liveThumb(w, h, draw, still = 0.5, dur = 1.2) {
  const cv = h_canvas(w, h);
  draw(cv, still);
  let raf = 0, t0 = 0;
  const loop = ts => { if (!t0) t0 = ts; draw(cv, ((ts - t0) / 1000) / dur); raf = requestAnimationFrame(loop); };
  const on = () => { if (!raf) { t0 = 0; raf = requestAnimationFrame(loop); } };
  const off = () => { cancelAnimationFrame(raf); raf = 0; draw(cv, still); };
  return { cv, on, off };
}
const h_canvas = (w, hh) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; };

function chipsRow(cats, cur, pick) {
  return h('div', { class: 'chips scroll' }, ['전체', ...cats].map(c => h('button', { class: 'chip' + (cur === c ? ' on' : ''), onclick: () => pick(c) }, c)));
}
const uniq = arr => [...new Set(arr)];

// ---------- 전환 ----------
const tState = { cat: '전체', q: '', dur: 0.8 };
export function applyTransitionToClip(c, type, dur = tState.dur) {
  c.trans = type === 'none' ? null : { type, dur };
}
export function applyTransition(type) {
  let c = selClip();
  if (!c || c.kind === 'audio') {
    // 선택이 없으면 재생 위치에서 가장 가까운 클립 시작점에 적용
    const near = S.project.clips.filter(x => x.kind !== 'audio').map(x => ({ x, d: Math.abs(x.start - S.time) })).sort((a, b) => a.d - b.d)[0];
    if (near && near.d < 0.6) c = near.x;
  }
  if (!c || c.kind === 'audio') { toast('전환을 넣을 클립을 먼저 선택하거나, 클립이 시작하는 곳에 재생 위치를 맞춰 주세요.', 3800); return; }
  applyTransitionToClip(c, type);
  select(c.id); commit();
  toast('클립이 시작될 때 전환이 적용됐어요');
}
export function renderTransitionTab(panel, rerender) {
  const cats = uniq(TRANSITIONS.map(t => t.cat));
  const list = TRANSITIONS.filter(t => (tState.cat === '전체' || t.cat === tState.cat) && (!tState.q || t.name.includes(tState.q)));
  const q = h('input', { class: 'inp search', type: 'search', placeholder: '전환 검색 (예: 닦기, 줌)', value: tState.q, oninput: e => { tState.q = e.target.value; renderGrid(); } });
  const durLbl = h('span', { class: 'num-lbl' }, tState.dur.toFixed(1) + '초');
  const dur = h('input', { type: 'range', min: 0.2, max: 2.5, step: 0.1, value: tState.dur, oninput: e => { tState.dur = +e.target.value; durLbl.textContent = tState.dur.toFixed(1) + '초'; const c = selClip(); if (c?.trans) { c.trans.dur = tState.dur; } }, onchange: () => { if (selClip()?.trans) commit(); } });
  panel.append(
    h('p', { class: 'muted small' }, '클립을 고르고 전환을 누르면 그 클립이 시작될 때 적용돼요. 앞 클립과 바로 이어 붙어 있으면 두 장면이 겹쳐서 바뀌어요.'),
    h('div', { class: 'search-row' }, icon('zoomIn', 18), q),
    chipsRow(cats, tState.cat, c => { tState.cat = c; rerender(); }),
    h('div', { class: 'row rng' }, h('span', { class: 'rl' }, '길이'), dur, durLbl));
  const grid = h('div', { class: 'tr-grid' });
  panel.append(grid, h('button', { class: 'btn sm full', onclick: () => applyTransition('none') }, '선택한 클립의 전환 없애기'), h('p', { class: 'muted tiny' }, `전환 ${TRANSITIONS.length}종`));
  function renderGrid() {
    grid.innerHTML = '';
    for (const t of TRANSITIONS.filter(t => (tState.cat === '전체' || t.cat === tState.cat) && (!tState.q || t.name.includes(tState.q)))) {
      const th = liveThumb(200, Math.round(200 * (S.project.h / S.project.w)), (cv, p) => drawTransitionThumb(cv, t.id, p), 0.5, 1.4);
      const card = h('button', { class: 'tr-card', title: t.name, onclick: () => applyTransition(t.id), onpointerenter: th.on, onpointerleave: th.off }, h('div', { class: 'tr-thumb' }, th.cv), h('small', {}, t.name));
      card.draggable = true;
      card.addEventListener('dragstart', e => { e.dataTransfer.setData('text/cutflow', JSON.stringify({ type: 'trans', id: t.id })); e.dataTransfer.effectAllowed = 'copy'; });
      grid.append(card);
    }
    if (!grid.children.length) grid.append(h('p', { class: 'muted small' }, '찾는 전환이 없어요.'));
  }
  renderGrid();
}

// ---------- 오버레이 ----------
const oState = { cat: '전체', q: '' };
export function addOverlay(def, opt) {
  const c = addElement('overlay', { ov: { id: def.id, color: null, amount: 1, speed: 1, seed: 0 }, name: def.name, blend: def.blend || 'source-over', dur: 5 }, { mode: 'overlay', ...opt });
  return c;
}
export function renderOverlayTab(panel, rerender) {
  const cats = uniq(OVERLAYS.map(t => t.cat));
  const q = h('input', { class: 'inp search', type: 'search', placeholder: '오버레이 검색 (예: 눈, 별, 필름)', value: oState.q, oninput: e => { oState.q = e.target.value; renderGrid(); } });
  panel.append(h('p', { class: 'muted small' }, '영상 위에 겹쳐 올리는 움직이는 효과예요. 추가한 뒤 오른쪽에서 양·속도·색을 바꿀 수 있어요.'),
    h('div', { class: 'search-row' }, icon('zoomIn', 18), q), chipsRow(cats, oState.cat, c => { oState.cat = c; rerender(); }));
  const grid = h('div', { class: 'tr-grid' }); panel.append(grid, h('p', { class: 'muted tiny' }, `오버레이 ${OVERLAYS.length}종`));
  function renderGrid() {
    grid.innerHTML = '';
    for (const o of OVERLAYS.filter(o => (oState.cat === '전체' || o.cat === oState.cat) && (!oState.q || o.name.includes(oState.q)))) {
      const th = liveThumb(200, Math.round(200 * (S.project.h / S.project.w)), (cv, p) => drawProcThumb(cv, o.id, 'overlay', 1.1 + p * 3), 0.2, 4);
      const card = h('button', { class: 'tr-card', title: o.name, onclick: () => addOverlay(o), onpointerenter: th.on, onpointerleave: th.off }, h('div', { class: 'tr-thumb' }, th.cv), h('small', {}, o.name));
      card.draggable = true;
      card.addEventListener('dragstart', e => { e.dataTransfer.setData('text/cutflow', JSON.stringify({ type: 'overlay', id: o.id })); e.dataTransfer.effectAllowed = 'copy'; });
      grid.append(card);
    }
  }
  renderGrid();
}

// ---------- 배경 ----------
const SOLIDS = ['#000000', '#ffffff', '#1d1c24', '#374151', '#9ca3af', '#e5e7eb', '#ef4444', '#f97316', '#f59e0b', '#facc15', '#84cc16', '#22c55e', '#14b8a6', '#06b6d4', '#3b82f6', '#6366f1',
  '#8b5cf6', '#a855f7', '#d946ef', '#ec4899', '#f43f5e', '#fde2e4', '#ffe5b4', '#fff1c1', '#e2f0cb', '#cde7f0', '#dbd0f5', '#f5d0e6', '#7f1d1d', '#14532d', '#1e3a8a', '#4c1d95'];
const GRADS = [
  ['#7c5cff', '#22d3ee'], ['#ff6a88', '#ff99ac'], ['#f6d365', '#fda085'], ['#43e97b', '#38f9d7'], ['#4facfe', '#00f2fe'], ['#fa709a', '#fee140'], ['#30cfd0', '#330867'], ['#a18cd1', '#fbc2eb'],
  ['#ff0844', '#ffb199'], ['#0f2027', '#2c5364'], ['#232526', '#414345'], ['#ee9ca7', '#ffdde1'], ['#ff512f', '#dd2476'], ['#1d976c', '#93f9b9'], ['#141e30', '#243b55'], ['#f7971e', '#ffd200'],
  ['#667eea', '#764ba2'], ['#f093fb', '#f5576c'], ['#5ee7df', '#b490ca'], ['#d299c2', '#fef9d7'], ['#89f7fe', '#66a6ff'], ['#fddb92', '#d1fdff'], ['#9890e3', '#b1f4cf'], ['#fcb69f', '#ffecd2'],
  ['#e0c3fc', '#8ec5fc'], ['#c471f5', '#fa71cd'], ['#48c6ef', '#6f86d6'], ['#feada6', '#f5efef'], ['#a8edea', '#fed6e3'], ['#ff9a9e', '#fad0c4'], ['#ffecd2', '#fcb69f'], ['#a1c4fd', '#c2e9fb'],
  ['#fbc2eb', '#a6c1ee'], ['#84fab0', '#8fd3f4'], ['#cfd9df', '#e2ebf0'], ['#f5f7fa', '#c3cfe2'], ['#0ba360', '#3cba92'], ['#2af598', '#009efd'], ['#b721ff', '#21d4fd'], ['#08aeea', '#2af598'],
  ['#fee140', '#fa709a'], ['#6a11cb', '#2575fc'], ['#434343', '#000000'], ['#0f0c29', '#302b63'], ['#ff758c', '#ff7eb3'], ['#00c6fb', '#005bea'], ['#f83600', '#f9d423'], ['#3a1c71', '#d76d77'],
];
const bState = { cat: '전체' };
export function renderBgTab(panel, rerender, drag) {
  const cats = ['단색', '그라데이션', ...uniq(BACKGROUNDS.map(b => b.cat))];
  panel.append(h('p', { class: 'muted small' }, '배경은 맨 아래 트랙에 들어가요. 사진·영상 배경은 "사진"·"동영상" 탭에서 찾을 수 있어요.'), chipsRow(cats, bState.cat, c => { bState.cat = c; rerender(); }));
  const show = c => bState.cat === '전체' || bState.cat === c;
  const sec = (title, el) => h('div', { class: 'lib-sec' }, h('h4', {}, title), el);
  if (show('단색')) {
    const g = h('div', { class: 'swatch-grid' });
    for (const c of SOLIDS) { const bg = { type: 'solid', c1: c, c2: c, angle: 0, animate: false }; g.append(drag(h('button', { class: 'swatch', style: { background: c }, title: c, onclick: () => addElement('color', { bg }) }), { type: 'bg', bg })); }
    panel.append(sec(`단색 ${SOLIDS.length}`, g));
  }
  if (show('그라데이션')) {
    const g = h('div', { class: 'swatch-grid' });
    GRADS.forEach(([a, b], i) => { const bg = { type: i % 5 === 4 ? 'radial' : 'linear', c1: a, c2: b, angle: (i * 37) % 360, animate: false }; g.append(drag(h('button', { class: 'swatch', style: { background: bg.type === 'radial' ? `radial-gradient(${a},${b})` : `linear-gradient(${bg.angle + 90}deg,${a},${b})` }, onclick: () => addElement('color', { bg }) }), { type: 'bg', bg })); });
    const g2 = h('div', { class: 'swatch-grid' });
    GRADS.slice(0, 12).forEach(([a, b]) => { const bg = { type: 'linear', c1: a, c2: b, angle: 0, animate: true }; g2.append(drag(h('button', { class: 'swatch anim', style: { background: `linear-gradient(90deg,${a},${b},${a})` }, onclick: () => addElement('color', { bg }) }), { type: 'bg', bg })); });
    panel.append(sec(`그라데이션 ${GRADS.length}`, g), sec('흐르는 그라데이션', g2));
  }
  for (const cat of uniq(BACKGROUNDS.map(b => b.cat))) {
    if (!show(cat)) continue;
    const grid = h('div', { class: 'tr-grid' });
    for (const b of BACKGROUNDS.filter(x => x.cat === cat)) {
      const th = liveThumb(200, Math.round(200 * (S.project.h / S.project.w)), (cv, p) => drawProcThumb(cv, b.id, 'bg', 1 + p * 4), 0.2, 4);
      const card = h('button', { class: 'tr-card', title: b.name, onclick: () => addElement('color', { bg: { type: 'proc', id: b.id, color: null, amount: 1, speed: 1, seed: 0, c1: '#000', c2: '#000', angle: 0, animate: false }, name: b.name }), onpointerenter: th.on, onpointerleave: th.off }, h('div', { class: 'tr-thumb' }, th.cv), h('small', {}, b.name));
      grid.append(card);
    }
    panel.append(sec(`${cat} ${BACKGROUNDS.filter(x => x.cat === cat).length}`, grid));
  }
}
