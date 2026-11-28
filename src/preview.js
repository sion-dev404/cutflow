// 미리보기 화면: 크기 맞춤, 요소 선택·이동·크기·회전
import { S, on, emit, commit, select, clipById, trackById } from './store.js';
import { view, boxes, requestDraw } from './engine.js';
import { clamp } from './ui.js';

let wrap, canvas, guides = { x: false, y: false }, drag = null;

export function initPreview(stage) {
  wrap = stage;
  canvas = document.createElement('canvas');
  canvas.className = 'preview-canvas';
  wrap.append(canvas);
  view.canvas = canvas;
  view.overlay = drawOverlay;
  new ResizeObserver(fit).observe(wrap);
  on('resize', fit);
  on('select', requestDraw);
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('dblclick', () => { if (clipById(S.sel)?.kind === 'text') emit('focusInspector'); });
  fit();
}

export function fit() {
  const P = S.project; if (!P || !wrap) return;
  const r = wrap.getBoundingClientRect();
  const ar = P.w / P.h;
  let w = r.width - 16, hh = r.height - 16;
  if (w / hh > ar) w = hh * ar; else hh = w / ar;
  w = Math.max(40, w); hh = Math.max(40, hh);
  canvas.style.width = w + 'px'; canvas.style.height = hh + 'px';
  const dpr = Math.min(2, devicePixelRatio || 1);
  const cw = Math.round(w * dpr), ch = Math.round(hh * dpr);
  if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
  requestDraw();
}

const k = () => canvas.width / S.project.w;  // 프로젝트 단위 -> 캔버스 픽셀

function toProj(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * S.project.w, y: (e.clientY - r.top) / r.height * S.project.h };
}
function local(b, p) {
  const a = -b.rot * Math.PI / 180, dx = p.x - b.cx, dy = p.y - b.cy;
  return { x: dx * Math.cos(a) - dy * Math.sin(a), y: dx * Math.sin(a) + dy * Math.cos(a) };
}
function handleSize() { return (matchMedia('(pointer: coarse)').matches ? 24 : 14) / (canvas.getBoundingClientRect().width / S.project.w); }

function hit(p) {
  const hs = handleSize();
  const sel = boxes.find(b => b.id === S.sel);
  if (sel) {
    const l = local(sel, p);
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const [sx, sy] of corners) if (Math.abs(l.x - sx * sel.w / 2) < hs && Math.abs(l.y - sy * sel.h / 2) < hs) return { b: sel, mode: 'scale' };
    const ry = -sel.h / 2 - 26 / (canvas.getBoundingClientRect().width / S.project.w);
    if (Math.abs(l.x) < hs && Math.abs(l.y - ry) < hs) return { b: sel, mode: 'rotate' };
  }
  for (let i = boxes.length - 1; i >= 0; i--) {
    const b = boxes[i];
    const tr = trackById(clipById(b.id)?.track);
    if (tr?.locked) continue;
    const l = local(b, p);
    if (Math.abs(l.x) <= b.w / 2 && Math.abs(l.y) <= b.h / 2) {
      // 화면 전체를 덮는 배경보다 선택된 것을 우선
      if (sel && b.id !== sel.id) { const ls = local(sel, p); if (Math.abs(ls.x) <= sel.w / 2 && Math.abs(ls.y) <= sel.h / 2) return { b: sel, mode: 'move' }; }
      return { b, mode: 'move' };
    }
  }
  return null;
}

function down(e) {
  if (S.exporting) return;
  const p = toProj(e);
  const ht = hit(p);
  if (!ht) { select(null); requestDraw(); return; }
  e.preventDefault();
  const c = clipById(ht.b.id);
  select(c.id);
  canvas.setPointerCapture(e.pointerId);
  const P = S.project;
  drag = { mode: ht.mode, c, p0: p, x0: c.x, y0: c.y, s0: c.scale, r0: c.rot, b: { ...ht.b }, moved: false };
  const a0 = Math.atan2(p.y - ht.b.cy, p.x - ht.b.cx);
  const d0 = Math.hypot(p.x - ht.b.cx, p.y - ht.b.cy);
  const move = ev => {
    const q = toProj(ev);
    drag.moved = true;
    if (drag.mode === 'move') {
      let nx = drag.x0 + (q.x - p.x) / P.w, ny = drag.y0 + (q.y - p.y) / P.h;
      const th = 10 / (canvas.getBoundingClientRect().width);
      guides.x = Math.abs(nx - 0.5) < th; guides.y = Math.abs(ny - 0.5) < th * P.w / P.h;
      if (guides.x) nx = 0.5; if (guides.y) ny = 0.5;
      c.x = nx; c.y = ny;
    } else if (drag.mode === 'scale') {
      const d = Math.hypot(q.x - drag.b.cx, q.y - drag.b.cy);
      c.scale = clamp(drag.s0 * d / Math.max(1, d0), 0.03, 10);
    } else {
      let r = drag.r0 + (Math.atan2(q.y - drag.b.cy, q.x - drag.b.cx) - a0) * 180 / Math.PI;
      r = ((r + 540) % 360) - 180;
      for (const s of [-180, -90, 0, 90, 180]) if (Math.abs(r - s) < 4) r = s;
      c.rot = Math.round(r);
    }
    requestDraw();
  };
  const up = () => {
    canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up);
    guides = { x: false, y: false };
    if (drag?.moved) { commit(); emit('props'); }
    drag = null; requestDraw();
  };
  canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
}

function drawOverlay(ctx) {
  const K = k();
  ctx.setTransform(K, 0, 0, K, 0, 0);
  const P = S.project;
  if (guides.x || guides.y) {
    ctx.strokeStyle = '#ff3df0'; ctx.lineWidth = 1.5 / K; ctx.setLineDash([8 / K, 6 / K]);
    ctx.beginPath();
    if (guides.x) { ctx.moveTo(P.w / 2, 0); ctx.lineTo(P.w / 2, P.h); }
    if (guides.y) { ctx.moveTo(0, P.h / 2); ctx.lineTo(P.w, P.h / 2); }
    ctx.stroke(); ctx.setLineDash([]);
  }
  const b = boxes.find(x => x.id === S.sel);
  if (b && !S.playing) {
    const hs = 6.5 / (canvas.getBoundingClientRect().width / S.project.w);
    ctx.save();
    ctx.translate(b.cx, b.cy); ctx.rotate(b.rot * Math.PI / 180);
    ctx.strokeStyle = '#8b6cff'; ctx.lineWidth = 2 / K * (devicePixelRatio > 1 ? 1.5 : 1);
    ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
    ctx.fillStyle = '#fff';
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      ctx.beginPath(); ctx.rect(sx * b.w / 2 - hs, sy * b.h / 2 - hs, hs * 2, hs * 2); ctx.fill(); ctx.stroke();
    }
    const ry = -b.h / 2 - 26 / (canvas.getBoundingClientRect().width / S.project.w);
    ctx.beginPath(); ctx.moveTo(0, -b.h / 2); ctx.lineTo(0, ry); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, ry, hs * 1.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
