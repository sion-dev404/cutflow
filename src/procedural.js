// 코드로 직접 그리는 오버레이(투명)와 움직이는 배경(불투명). 파일을 내려받지 않고 시간 t만으로 모양이 정해져서
// 미리보기와 내보내기가 항상 똑같이 나와요.
const TAU = Math.PI * 2;
const hs = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const mix = (a, b, p) => a + (b - a) * p;

function hex(c) { const n = parseInt((c || '#ffffff').slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
const rgba = (c, a) => { const [r, g, b] = hex(c); return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a))})`; };
const hsl = (h, s, l, a = 1) => `hsla(${((h % 360) + 360) % 360},${s}%,${l}%,${a})`;

function heart(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x - s * 0.55, y - s * 0.05, x - s * 0.3, y - s * 0.55, x, y - s * 0.22);
  ctx.bezierCurveTo(x + s * 0.3, y - s * 0.55, x + s * 0.55, y - s * 0.05, x, y + s * 0.35);
  ctx.closePath();
}
function starPath(ctx, x, y, r, n = 5, inner = 0.45, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = rot + Math.PI / n * i, rr = i % 2 ? r * inner : r; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath();
}
function glow(ctx, x, y, r, color, a = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, a)); g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

// 위에서 아래로(또는 아래에서 위로) 흐르는 입자
function flow(ctx, w, h, t, o, n, fn, opt = {}) {
  const u = o.u, cnt = Math.round(n * o.amount);
  const dir = opt.dir || 1, sp0 = (opt.speed || 1) * o.speed, sw = (opt.sway || 0) * u;
  for (let i = 0; i < cnt; i++) {
    const r1 = hs(i, o.seed + 1), r2 = hs(i, o.seed + 2), r3 = hs(i, o.seed + 3), r4 = hs(i, o.seed + 4);
    const sz = mix(opt.min || 6, opt.max || 14, r4) * u;
    const sp = (0.35 + r1) * sp0 * h * 0.22;
    const span = h + sz * 4;
    let y = ((r2 * span + t * sp) % span) - sz * 2; if (dir < 0) y = h - y;
    const x = r3 * w + Math.sin(t * (0.6 + r4 * 1.2) + i * 1.7) * sw;
    fn(ctx, x, y, sz, i, t, r1, r2, r3, r4);
  }
}
function drift(ctx, w, h, t, o, n, fn, opt = {}) {
  const u = o.u, cnt = Math.round(n * o.amount);
  for (let i = 0; i < cnt; i++) {
    const r1 = hs(i, o.seed + 11), r2 = hs(i, o.seed + 12), r3 = hs(i, o.seed + 13), r4 = hs(i, o.seed + 14);
    const sz = mix(opt.min || 6, opt.max || 30, r4) * u, sp = (opt.speed || 1) * o.speed;
    const x = ((r1 + Math.sin(t * 0.2 * sp + i) * 0.06 + t * 0.012 * sp * (r3 - 0.5) * 2) % 1 + 1) % 1 * w;
    const y = ((r2 + Math.cos(t * 0.17 * sp + i * 2) * 0.06 + t * 0.01 * sp * (r4 - 0.5) * 2) % 1 + 1) % 1 * h;
    fn(ctx, x, y, sz, i, t, r1, r2, r3, r4);
  }
}

const PAL = ['#ff5a7a', '#ffb23f', '#ffe14d', '#5ce08a', '#4db8ff', '#9b6bff', '#ff7ad9'];

// ---------- 오버레이 ----------
const OV = {
  confetti: (c, w, h, t, o) => flow(c, w, h, t, o, 90, (c, x, y, s, i, t, r1, r2, r3, r4) => {
    c.save(); c.translate(x, y); c.rotate(t * (2 + r1 * 4) + i); c.scale(1, Math.cos(t * (3 + r2 * 3) + i));
    c.fillStyle = o.color ? rgba(o.color, 1) : PAL[i % PAL.length]; c.fillRect(-s / 2, -s / 3, s, s * 0.6); c.restore();
  }, { speed: 1.4, sway: 40, min: 8, max: 18 }),
  snow: (c, w, h, t, o) => flow(c, w, h, t, o, 110, (c, x, y, s, i, t, r1) => { c.fillStyle = rgba(o.color || '#ffffff', 0.5 + r1 * 0.5); c.beginPath(); c.arc(x, y, s * 0.4, 0, TAU); c.fill(); }, { speed: 0.55, sway: 30, min: 4, max: 12 }),
  snowstorm: (c, w, h, t, o) => { flow(c, w, h, t, o, 240, (c, x, y, s, i, t, r1) => { c.fillStyle = rgba(o.color || '#ffffff', 0.4 + r1 * 0.6); c.beginPath(); c.arc(x, y, s * 0.35, 0, TAU); c.fill(); }, { speed: 1.6, sway: 90, min: 3, max: 10 }); c.fillStyle = 'rgba(220,235,255,0.12)'; c.fillRect(0, 0, w, h); },
  rain: (c, w, h, t, o) => flow(c, w, h, t, o, 130, (c, x, y, s, i, t, r1) => { c.strokeStyle = rgba(o.color || '#bcd6ff', 0.25 + r1 * 0.35); c.lineWidth = Math.max(1, s * 0.12); c.beginPath(); c.moveTo(x, y); c.lineTo(x - s * 0.6, y + s * 3.2); c.stroke(); }, { speed: 4, min: 8, max: 16 }),
  heavyrain: (c, w, h, t, o) => { flow(c, w, h, t, o, 320, (c, x, y, s, i, t, r1) => { c.strokeStyle = rgba(o.color || '#a9c7f5', 0.3 + r1 * 0.4); c.lineWidth = Math.max(1, s * 0.1); c.beginPath(); c.moveTo(x, y); c.lineTo(x - s * 0.9, y + s * 4); c.stroke(); }, { speed: 6, min: 8, max: 18 }); c.fillStyle = 'rgba(20,30,50,0.18)'; c.fillRect(0, 0, w, h); },
  hearts: (c, w, h, t, o) => flow(c, w, h, t, o, 28, (c, x, y, s, i, t, r1) => { c.fillStyle = o.color ? rgba(o.color, 0.9) : hsl(340 + r1 * 30, 90, 62, 0.9); heart(c, x, y, s * 2.4); c.fill(); }, { dir: -1, speed: 0.7, sway: 60, min: 10, max: 26 }),
  stars: (c, w, h, t, o) => drift(c, w, h, t, o, 60, (c, x, y, s, i, t, r1, r2, r3) => { const a = 0.35 + 0.65 * Math.abs(Math.sin(t * (1 + r3 * 2) + i)); c.fillStyle = rgba(o.color || '#fff6b0', a); starPath(c, x, y, s * 0.5, 4, 0.3); c.fill(); }, { min: 8, max: 26 }),
  sparkle: (c, w, h, t, o) => drift(c, w, h, t, o, 45, (c, x, y, s, i, t, r1, r2, r3) => { const p = (t * (0.5 + r3) + r1) % 1, a = Math.sin(p * Math.PI); c.save(); c.translate(x, y); c.rotate(p * 2); c.fillStyle = rgba(o.color || '#ffffff', a); starPath(c, 0, 0, s * (0.4 + a * 0.6), 4, 0.18); c.fill(); glow(c, 0, 0, s * 1.6, o.color || '#ffe9a8', a * 0.5); c.restore(); }, { min: 10, max: 34 }),
  bubbles: (c, w, h, t, o) => flow(c, w, h, t, o, 36, (c, x, y, s) => { c.strokeStyle = rgba(o.color || '#ffffff', 0.7); c.fillStyle = rgba(o.color || '#ffffff', 0.12); c.lineWidth = Math.max(1.5, s * 0.08); c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,0.6)'; c.beginPath(); c.arc(x - s * 0.35, y - s * 0.35, s * 0.18, 0, TAU); c.fill(); }, { dir: -1, speed: 0.6, sway: 40, min: 12, max: 52 }),
  fireflies: (c, w, h, t, o) => drift(c, w, h, t, o, 40, (c, x, y, s, i, t, r1, r2, r3) => { const a = 0.2 + 0.8 * Math.abs(Math.sin(t * (0.8 + r3) + i * 3)); glow(c, x, y, s * 2.2, o.color || '#d8ff6a', a); c.fillStyle = rgba('#ffffff', a); c.beginPath(); c.arc(x, y, s * 0.13, 0, TAU); c.fill(); }, { min: 10, max: 22, speed: 3 }),
  leaves: (c, w, h, t, o) => flow(c, w, h, t, o, 26, (c, x, y, s, i, t, r1, r2) => { c.save(); c.translate(x, y); c.rotate(t * (1 + r1) + i); c.fillStyle = o.color ? rgba(o.color, 1) : ['#e0572b', '#f2a33a', '#c9402b', '#8fb339'][i % 4]; c.beginPath(); c.ellipse(0, 0, s * 0.9, s * 0.45, 0, 0, TAU); c.fill(); c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-s * 0.9, 0); c.lineTo(s * 0.9, 0); c.stroke(); c.restore(); }, { speed: 0.7, sway: 90, min: 14, max: 30 }),
  petals: (c, w, h, t, o) => flow(c, w, h, t, o, 40, (c, x, y, s, i, t, r1) => { c.save(); c.translate(x, y); c.rotate(t * (0.8 + r1) + i); c.scale(1, 0.6 + 0.4 * Math.sin(t * 2 + i)); c.fillStyle = o.color ? rgba(o.color, 0.95) : hsl(335 + r1 * 15, 85, 85, 0.95); c.beginPath(); c.moveTo(0, -s); c.bezierCurveTo(s * 0.9, -s * 0.5, s * 0.6, s * 0.7, 0, s * 0.9); c.bezierCurveTo(-s * 0.6, s * 0.7, -s * 0.9, -s * 0.5, 0, -s); c.fill(); c.restore(); }, { speed: 0.6, sway: 120, min: 8, max: 18 }),
  embers: (c, w, h, t, o) => flow(c, w, h, t, o, 70, (c, x, y, s, i, t, r1) => { const a = 0.4 + 0.6 * Math.abs(Math.sin(t * 3 + i)); glow(c, x, y, s * 1.6, o.color || '#ff8a2b', a); c.fillStyle = rgba('#ffd9a0', a); c.beginPath(); c.arc(x, y, s * 0.25, 0, TAU); c.fill(); }, { dir: -1, speed: 1, sway: 50, min: 4, max: 11 }),
  bokeh: (c, w, h, t, o) => drift(c, w, h, t, o, 22, (c, x, y, s, i, t, r1, r2, r3) => { const a = 0.12 + 0.2 * Math.abs(Math.sin(t * 0.6 + i)); c.fillStyle = o.color ? rgba(o.color, a) : hsl(30 + r3 * 300, 85, 70, a); c.beginPath(); c.arc(x, y, s * 1.6, 0, TAU); c.fill(); c.strokeStyle = rgba('#ffffff', a * 0.7); c.lineWidth = 1.5; c.stroke(); }, { min: 14, max: 60, speed: 1.5 }),
  dust: (c, w, h, t, o) => drift(c, w, h, t, o, 80, (c, x, y, s, i, t, r1, r2, r3) => { c.fillStyle = rgba(o.color || '#fff4dc', 0.15 + 0.35 * Math.abs(Math.sin(t * 0.7 + i))); c.beginPath(); c.arc(x, y, s * 0.08 + 1, 0, TAU); c.fill(); }, { min: 4, max: 20, speed: 2 }),
  notes: (c, w, h, t, o) => flow(c, w, h, t, o, 18, (c, x, y, s, i, t, r1) => { c.save(); c.translate(x, y); c.rotate(Math.sin(t + i) * 0.4); c.font = `${s * 2.4}px "Noto Sans KR", sans-serif`; c.fillStyle = o.color ? rgba(o.color, 0.9) : hsl(i * 47, 85, 68, 0.9); c.textAlign = 'center'; c.fillText(['♪', '♫', '♬'][i % 3], 0, 0); c.restore(); }, { dir: -1, speed: 0.6, sway: 70, min: 12, max: 26 }),
  meteors: (c, w, h, t, o) => { const u = o.u, n = Math.round(6 * o.amount); for (let i = 0; i < n; i++) { const per = 2.4 / o.speed, ph = ((t + hs(i, o.seed + 5) * per) % per) / per; if (ph > 0.45) continue; const q = ph / 0.45, x0 = hs(Math.floor((t + hs(i, 9) * per) / per) + i, o.seed + 2) * w * 1.1, y0 = -40 * u, len = 260 * u, dx = -len * 0.7, dy = len * 0.7; const x = x0 + dx * q * 3, y = y0 + dy * q * 3; const g = c.createLinearGradient(x, y, x - dx, y - dy); g.addColorStop(0, rgba(o.color || '#ffffff', 1)); g.addColorStop(1, rgba(o.color || '#ffffff', 0)); c.strokeStyle = g; c.lineWidth = 3 * u; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x - dx, y - dy); c.stroke(); } },
  fireworks: (c, w, h, t, o) => {
    const u = o.u, K = Math.max(2, Math.round(5 * o.amount)), P = 2.4 / o.speed;
    for (let k = 0; k < K; k++) {
      const tt = t + k * P / K, cyc = Math.floor(tt / P), ph = (tt % P) / P;
      const cx = (0.15 + 0.7 * hs(cyc * 7 + k, o.seed + 1)) * w, cy = (0.15 + 0.4 * hs(cyc * 5 + k, o.seed + 2)) * h, col = o.color || PAL[(cyc + k) % PAL.length];
      if (ph < 0.3) { const q = ph / 0.3, y = mix(h, cy, 1 - (1 - q) * (1 - q)); c.fillStyle = rgba('#ffe9b0', 1); c.beginPath(); c.arc(cx, y, 3 * u, 0, TAU); c.fill(); c.strokeStyle = rgba('#ffe9b0', 0.4); c.lineWidth = 2 * u; c.beginPath(); c.moveTo(cx, y); c.lineTo(cx, y + 40 * u); c.stroke(); }
      else {
        const q = (ph - 0.3) / 0.7, n = 36, R = 300 * u * (1 - Math.pow(1 - q, 2.2));
        for (let i = 0; i < n; i++) { const a = i / n * TAU + hs(i, cyc) * 0.3, sp = 0.7 + 0.3 * hs(i, 3), x = cx + Math.cos(a) * R * sp, y = cy + Math.sin(a) * R * sp + q * q * 120 * u; c.fillStyle = rgba(col, (1 - q) * 0.95); c.beginPath(); c.arc(x, y, (3.2 - q * 2) * u, 0, TAU); c.fill(); }
      }
    }
  },
  lightning: (c, w, h, t, o) => {
    const per = 2.2 / o.speed, cyc = Math.floor(t / per), ph = (t % per) / per;
    if (hs(cyc, o.seed + 3) < 0.35 || ph > 0.14) return;
    const a = 1 - ph / 0.14; c.fillStyle = rgba(o.color || '#dfe9ff', a * 0.55 * o.amount); c.fillRect(0, 0, w, h);
    let x = (0.2 + 0.6 * hs(cyc, o.seed + 4)) * w, y = 0; c.strokeStyle = rgba('#ffffff', a); c.lineWidth = 5 * o.u; c.shadowColor = o.color || '#9bb8ff'; c.shadowBlur = 24 * o.u; c.beginPath(); c.moveTo(x, y);
    for (let i = 0; i < 14; i++) { x += (hs(cyc * 20 + i, 8) - 0.5) * 120 * o.u; y += h / 13; c.lineTo(x, y); } c.stroke(); c.shadowBlur = 0;
  },
  balloons: (c, w, h, t, o) => flow(c, w, h, t, o, 14, (c, x, y, s, i, t, r1) => { const col = o.color || PAL[i % PAL.length]; c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y + s * 1.3); c.quadraticCurveTo(x + Math.sin(t * 2 + i) * 8, y + s * 2.2, x, y + s * 3.2); c.stroke(); c.fillStyle = rgba(col, 0.95); c.beginPath(); c.ellipse(x, y, s * 0.9, s * 1.15, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(x - s * 0.3, y - s * 0.4, s * 0.18, s * 0.3, 0.5, 0, TAU); c.fill(); }, { dir: -1, speed: 0.5, sway: 40, min: 22, max: 40 }),
  leakWarm: (c, w, h, t, o) => { c.globalCompositeOperation = 'screen'; for (let i = 0; i < 3; i++) glow(c, w * (0.5 + 0.55 * Math.sin(t * 0.35 * o.speed + i * 2.1)), h * (0.35 + 0.4 * Math.cos(t * 0.28 * o.speed + i)), Math.max(w, h) * (0.55 + i * 0.1), o.color || ['#ff9a3d', '#ff5a3d', '#ffd36b'][i], 0.55 * o.amount); },
  leakCool: (c, w, h, t, o) => { c.globalCompositeOperation = 'screen'; for (let i = 0; i < 3; i++) glow(c, w * (0.5 + 0.55 * Math.sin(t * 0.3 * o.speed + i * 2.4)), h * (0.4 + 0.4 * Math.cos(t * 0.33 * o.speed + i)), Math.max(w, h) * (0.55 + i * 0.1), o.color || ['#4dd0ff', '#7a5cff', '#ff7ad9'][i], 0.5 * o.amount); },
  leakRainbow: (c, w, h, t, o) => { c.globalCompositeOperation = 'screen'; const g = c.createLinearGradient(w * ((t * 0.12 * o.speed) % 2 - 0.5), 0, w * ((t * 0.12 * o.speed) % 2 + 0.5), h); ['#ff3d6e', '#ffb13d', '#fff23d', '#3dff8a', '#3db8ff', '#8a3dff'].forEach((col, i, a) => g.addColorStop(i / (a.length - 1), rgba(col, 0.35 * o.amount))); c.fillStyle = g; c.fillRect(0, 0, w, h); },
  flare: (c, w, h, t, o) => { c.globalCompositeOperation = 'screen'; const x = w * (0.2 + 0.6 * ((Math.sin(t * 0.3 * o.speed) + 1) / 2)), y = h * 0.3; glow(c, x, y, Math.max(w, h) * 0.35, o.color || '#fff0c0', 0.9 * o.amount); for (let i = 1; i < 6; i++) { const px = mix(x, w - x, i / 6), py = mix(y, h - y, i / 6); glow(c, px, py, (20 + i * 14) * o.u, ['#ff9a3d', '#7ad9ff', '#ff6ad9', '#9aff7a', '#ffd36b'][i % 5], 0.35 * o.amount); } },
  rays: (c, w, h, t, o) => { c.globalCompositeOperation = 'screen'; const cx = w * 0.5, cy = -h * 0.1, n = 9; for (let i = 0; i < n; i++) { const a = Math.PI / 2 + (i - n / 2) * 0.17 + Math.sin(t * 0.3 * o.speed + i) * 0.04, sp = 0.05 + 0.04 * hs(i, 1); const g = c.createLinearGradient(cx, cy, cx + Math.cos(a) * h * 1.3, cy + Math.sin(a) * h * 1.3); g.addColorStop(0, rgba(o.color || '#fff2c0', 0.55 * o.amount)); g.addColorStop(1, rgba(o.color || '#fff2c0', 0)); c.fillStyle = g; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a - sp) * h * 1.5, cy + Math.sin(a - sp) * h * 1.5); c.lineTo(cx + Math.cos(a + sp) * h * 1.5, cy + Math.sin(a + sp) * h * 1.5); c.fill(); } },
  grain: (c, w, h, t, o) => { const f = Math.floor(t * 24), n = Math.round(1400 * o.amount); for (let i = 0; i < n; i++) { const x = hs(i + f * 13, o.seed + 1) * w, y = hs(i + f * 17, o.seed + 2) * h, v = hs(i, f) > 0.5 ? 255 : 0; c.fillStyle = `rgba(${v},${v},${v},0.16)`; c.fillRect(x, y, 2 * o.u + 1, 2 * o.u + 1); } },
  scratches: (c, w, h, t, o) => { const f = Math.floor(t * 12); for (let i = 0; i < 6 * o.amount; i++) { if (hs(f + i, 5) < 0.55) continue; const x = hs(f * 3 + i, 6) * w; c.strokeStyle = `rgba(255,255,255,${0.15 + 0.25 * hs(f + i, 7)})`; c.lineWidth = 1 * o.u + 0.5; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + (hs(f + i, 8) - 0.5) * 20 * o.u, h); c.stroke(); } for (let i = 0; i < 14 * o.amount; i++) { c.fillStyle = `rgba(255,255,255,${0.2 + 0.4 * hs(f + i, 9)})`; c.beginPath(); c.arc(hs(f * 2 + i, 10) * w, hs(f * 5 + i, 11) * h, (1 + 3 * hs(i, f)) * o.u, 0, TAU); c.fill(); } },
  vhs: (c, w, h, t, o) => { const f = Math.floor(t * 20); for (let i = 0; i < 3; i++) { const y = ((t * 0.3 * o.speed + i * 0.37) % 1) * h; c.fillStyle = `rgba(255,255,255,${0.05 + 0.07 * o.amount})`; c.fillRect(0, y, w, 6 * o.u * (1 + i)); } for (let i = 0; i < 4; i++) { if (hs(f + i, 2) < 0.7) continue; const y = hs(f + i, 3) * h; c.fillStyle = `rgba(255,255,255,${0.35 * o.amount})`; c.fillRect(0, y, w * (0.2 + 0.6 * hs(f, i)), 2 * o.u); } c.fillStyle = 'rgba(255,0,60,0.04)'; c.fillRect(0, 0, w, h); },
  scanlines: (c, w, h, t, o) => { c.fillStyle = `rgba(0,0,0,${0.28 * o.amount})`; const s = Math.max(2, Math.round(3 * o.u)); const off = (t * 20 * o.speed) % (s * 2); for (let y = -off; y < h; y += s * 2) c.fillRect(0, y, w, s); },
  flicker: (c, w, h, t, o) => { const a = 0.08 * o.amount * (0.5 + 0.5 * hs(Math.floor(t * 18), o.seed)) + (hs(Math.floor(t * 9), 4) > 0.92 ? 0.12 : 0); c.fillStyle = `rgba(255,255,255,${a})`; c.fillRect(0, 0, w, h); },
  vignette: (c, w, h, t, o) => { const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.hypot(w, h) * 0.6); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, rgba(o.color || '#000000', 0.8 * o.amount)); c.fillStyle = g; c.fillRect(0, 0, w, h); },
  strobe: (c, w, h, t, o) => { c.fillStyle = rgba(o.color || '#ffffff', (Math.floor(t * 8 * o.speed) % 2) * 0.45 * o.amount); c.fillRect(0, 0, w, h); },
  pulseGlow: (c, w, h, t, o) => { const a = (0.5 + 0.5 * Math.sin(t * 3 * o.speed)) * 0.5 * o.amount, g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.hypot(w, h) * 0.55); g.addColorStop(0, rgba(o.color || '#ff3d6e', 0)); g.addColorStop(1, rgba(o.color || '#ff3d6e', a)); c.fillStyle = g; c.fillRect(0, 0, w, h); },
  filmBurn: (c, w, h, t, o) => { c.globalCompositeOperation = 'screen'; const per = 3 / o.speed, ph = (t % per) / per, a = Math.sin(Math.min(1, ph / 0.5) * Math.PI) * (ph < 0.5 ? 1 : 0); if (a <= 0) return; const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, rgba('#ff5a1f', a * 0.9 * o.amount)); g.addColorStop(0.5, rgba('#ffb347', a * 0.7 * o.amount)); g.addColorStop(1, rgba('#ff3d1f', a * 0.9 * o.amount)); c.fillStyle = g; c.fillRect(0, 0, w, h); },
  letterbox: (c, w, h, t, o) => { const bh = h * 0.12 * o.amount; c.fillStyle = o.color || '#000000'; c.fillRect(0, 0, w, bh); c.fillRect(0, h - bh, w, bh); },
  rec: (c, w, h, t, o) => { const u = o.u, m = 60 * u; c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 4 * u; const L = 60 * u; [[m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]].forEach(([x, y, a, b]) => { c.beginPath(); c.moveTo(x, y + b * L); c.lineTo(x, y); c.lineTo(x + a * L, y); c.stroke(); }); if (Math.floor(t * 1.2) % 2 === 0) { c.fillStyle = '#ff2b2b'; c.beginPath(); c.arc(m + 24 * u, m + 70 * u, 14 * u, 0, TAU); c.fill(); } c.fillStyle = '#ffffff'; c.font = `700 ${38 * u}px "Noto Sans KR", monospace`; c.textBaseline = 'middle'; c.fillText('REC', m + 50 * u, m + 70 * u); const s = Math.floor(t), mm = String(Math.floor(s / 60)).padStart(2, '0'), ss = String(s % 60).padStart(2, '0'); c.textAlign = 'right'; c.fillText(`${mm}:${ss}`, w - m, m + 70 * u); c.textAlign = 'left'; },
  viewfinder: (c, w, h, t, o) => { const u = o.u, cx = w / 2, cy = h / 2, s = Math.min(w, h) * 0.12; c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 3 * u; c.beginPath(); c.moveTo(cx - s, cy); c.lineTo(cx - s * 0.25, cy); c.moveTo(cx + s * 0.25, cy); c.lineTo(cx + s, cy); c.moveTo(cx, cy - s); c.lineTo(cx, cy - s * 0.25); c.moveTo(cx, cy + s * 0.25); c.lineTo(cx, cy + s); c.stroke(); c.lineWidth = 2 * u; c.strokeStyle = 'rgba(255,255,255,0.45)'; for (let i = 1; i < 3; i++) { c.beginPath(); c.moveTo(w * i / 3, 0); c.lineTo(w * i / 3, h); c.moveTo(0, h * i / 3); c.lineTo(w, h * i / 3); c.stroke(); } },
  borderGlow: (c, w, h, t, o) => { const a = 0.55 + 0.25 * Math.sin(t * 2.5 * o.speed), col = o.color || '#7c5cff'; for (let i = 0; i < 4; i++) { const g = i < 2 ? c.createLinearGradient(0, i ? h : 0, 0, i ? h - h * 0.12 : h * 0.12) : c.createLinearGradient(i === 2 ? 0 : w, 0, i === 2 ? w * 0.12 : w - w * 0.12, 0); g.addColorStop(0, rgba(col, a * o.amount)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(0, 0, w, h); } },
  speedlines: (c, w, h, t, o) => { const n = 70, f = Math.floor(t * 14 * o.speed); c.fillStyle = rgba(o.color || '#ffffff', 0.9); for (let i = 0; i < n; i++) { const a = hs(i + f * 3, 1) * TAU, r0 = Math.min(w, h) * (0.3 + 0.25 * hs(i + f, 2)), r1 = Math.hypot(w, h) * 0.6, wd = (0.004 + 0.012 * hs(i, 3)) * o.amount; c.beginPath(); c.moveTo(w / 2 + Math.cos(a - wd) * r1, h / 2 + Math.sin(a - wd) * r1); c.lineTo(w / 2 + Math.cos(a + wd) * r1, h / 2 + Math.sin(a + wd) * r1); c.lineTo(w / 2 + Math.cos(a) * r0, h / 2 + Math.sin(a) * r0); c.fill(); } },
  equalizer: (c, w, h, t, o) => { const n = 32, bw = w / n; for (let i = 0; i < n; i++) { const v = 0.15 + 0.85 * Math.abs(Math.sin(t * (2 + hs(i, 1) * 3) * o.speed + i)) * (0.5 + 0.5 * hs(i, 2)), bh = v * h * 0.3 * o.amount; c.fillStyle = o.color ? rgba(o.color, 0.9) : hsl(i / n * 300, 85, 62, 0.9); c.fillRect(i * bw + bw * 0.15, h - bh, bw * 0.7, bh); } },
  circlesPulse: (c, w, h, t, o) => { for (let i = 0; i < 5; i++) { const p = ((t * 0.35 * o.speed + i / 5) % 1); c.strokeStyle = rgba(o.color || '#ffffff', (1 - p) * 0.8 * o.amount); c.lineWidth = 4 * o.u; c.beginPath(); c.arc(w / 2, h / 2, p * Math.hypot(w, h) * 0.5, 0, TAU); c.stroke(); } },
  gridPulse: (c, w, h, t, o) => { const s = 90 * o.u; c.strokeStyle = rgba(o.color || '#7cf3ff', 0.25 + 0.2 * Math.sin(t * 2 * o.speed)); c.lineWidth = 1.5 * o.u; for (let x = 0; x <= w; x += s) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y <= h; y += s) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } },
  waveLines: (c, w, h, t, o) => { c.strokeStyle = rgba(o.color || '#ffffff', 0.6); c.lineWidth = 3 * o.u; for (let k = 0; k < 6; k++) { c.beginPath(); for (let x = 0; x <= w; x += 12) { const y = h * (0.55 + k * 0.07) + Math.sin(x * 0.006 + t * (1 + k * 0.2) * o.speed) * 30 * o.u * o.amount; x ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); } },
  radar: (c, w, h, t, o) => { const r = Math.min(w, h) * 0.4, a0 = t * 2 * o.speed; c.strokeStyle = rgba(o.color || '#6aff9a', 0.6); c.lineWidth = 2 * o.u; for (let i = 1; i <= 4; i++) { c.beginPath(); c.arc(w / 2, h / 2, r * i / 4, 0, TAU); c.stroke(); } const g = c.createConicGradient ? c.createConicGradient(a0, w / 2, h / 2) : null; if (g) { g.addColorStop(0, rgba(o.color || '#6aff9a', 0.55)); g.addColorStop(0.25, rgba(o.color || '#6aff9a', 0)); g.addColorStop(1, rgba(o.color || '#6aff9a', 0)); c.fillStyle = g; c.beginPath(); c.arc(w / 2, h / 2, r, 0, TAU); c.fill(); } },
  zigzag: (c, w, h, t, o) => { c.strokeStyle = rgba(o.color || '#ffe14d', 0.9); c.lineWidth = 8 * o.u; c.lineJoin = 'round'; for (let k = 0; k < 3; k++) { c.beginPath(); for (let x = -40; x <= w + 40; x += 40 * o.u) { const y = h * (0.2 + k * 0.3) + ((Math.round((x + t * 80 * o.speed) / (40 * o.u)) % 2) ? -1 : 1) * 24 * o.u; x > -40 ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); } },
  halftone: (c, w, h, t, o) => { const s = 38 * o.u; for (let y = 0; y < h + s; y += s) for (let x = 0; x < w + s; x += s) { const d = Math.hypot(x - w / 2, y - h / 2) / (Math.hypot(w, h) / 2), r = Math.max(0, (d - 0.25 + 0.1 * Math.sin(t * o.speed * 2)) * s * 0.7 * o.amount); c.fillStyle = rgba(o.color || '#000000', 0.55); c.beginPath(); c.arc(x + (Math.round(y / s) % 2) * s / 2, y, r, 0, TAU); c.fill(); } },
};

// ---------- 움직이는 배경 ----------
const BG = {
  aurora: (c, w, h, t, o) => { c.fillStyle = '#071427'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'screen'; const cols = o.color ? [o.color, o.color, o.color] : ['#2bff9c', '#3d8bff', '#b36bff']; for (let k = 0; k < 3; k++) { c.fillStyle = rgba(cols[k], 0.28); c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 20) c.lineTo(x, h * (0.45 + 0.12 * k) + Math.sin(x * 0.004 + t * 0.5 * o.speed + k * 2) * h * 0.14 + Math.sin(x * 0.011 - t * 0.3 * o.speed) * h * 0.05); c.lineTo(w, h); c.closePath(); c.filter = 'none'; c.fill(); } c.globalCompositeOperation = 'source-over'; },
  meshFlow: (c, w, h, t, o) => { c.fillStyle = o.color || '#2a1a66'; c.fillRect(0, 0, w, h); const cols = ['#ff5a9a', '#5a7bff', '#2bd9c0', '#ffb347']; for (let i = 0; i < 4; i++) glow(c, w * (0.5 + 0.45 * Math.sin(t * 0.25 * o.speed + i * 1.7)), h * (0.5 + 0.45 * Math.cos(t * 0.2 * o.speed + i * 2.3)), Math.max(w, h) * 0.6, cols[i], 0.85); },
  plasma: (c, w, h, t, o) => { const s = 14 * o.u + 4; for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) { const v = Math.sin(x * 0.008 + t * o.speed) + Math.sin(y * 0.01 + t * 0.7 * o.speed) + Math.sin((x + y) * 0.006 + t * 0.5 * o.speed) + Math.sin(Math.hypot(x - w / 2, y - h / 2) * 0.01 - t * o.speed); c.fillStyle = hsl((o.color ? 260 : 200) + v * 45, 85, 52); c.fillRect(x, y, s + 1, s + 1); } },
  starfield: (c, w, h, t, o) => { c.fillStyle = '#05060f'; c.fillRect(0, 0, w, h); for (let i = 0; i < 160 * o.amount; i++) { const z = ((hs(i, 1) + t * 0.12 * o.speed) % 1), r = z * z, x = w / 2 + (hs(i, 2) - 0.5) * w * 2.2 * z, y = h / 2 + (hs(i, 3) - 0.5) * h * 2.2 * z; c.fillStyle = rgba(o.color || '#ffffff', Math.min(1, z * 1.4)); c.beginPath(); c.arc(x, y, 0.4 + r * 3.4 * o.u, 0, TAU); c.fill(); } },
  bubblesBg: (c, w, h, t, o) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, o.color || '#2bb0ff'); g.addColorStop(1, '#0a3a86'); c.fillStyle = g; c.fillRect(0, 0, w, h); OV.bubbles(c, w, h, t, { ...o, color: '#ffffff' }); },
  wavesBg: (c, w, h, t, o) => { c.fillStyle = o.color || '#12356b'; c.fillRect(0, 0, w, h); for (let k = 0; k < 4; k++) { c.fillStyle = `rgba(255,255,255,${0.07 + k * 0.03})`; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 16) c.lineTo(x, h * (0.4 + k * 0.14) + Math.sin(x * 0.005 + t * (0.6 + k * 0.15) * o.speed + k) * 32 * o.u); c.lineTo(w, h); c.fill(); } },
  stripes: (c, w, h, t, o) => { const s = 90 * o.u, off = (t * 40 * o.speed) % (s * 2); c.fillStyle = o.color || '#ff6a5a'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,0.14)'; c.save(); c.rotate(-0.4); for (let x = -h - off; x < w + h; x += s * 2) c.fillRect(x, -h, s, h * 3); c.restore(); },
  dotsBg: (c, w, h, t, o) => { c.fillStyle = o.color || '#ffd84d'; c.fillRect(0, 0, w, h); const s = 70 * o.u; c.fillStyle = 'rgba(255,255,255,0.35)'; const off = (t * 20 * o.speed) % s; for (let y = -s; y < h + s; y += s) for (let x = -s; x < w + s; x += s) { c.beginPath(); c.arc(x + off + (Math.round(y / s) % 2) * s / 2, y + off, s * 0.22, 0, TAU); c.fill(); } },
  gridBg: (c, w, h, t, o) => { c.fillStyle = o.color || '#101a33'; c.fillRect(0, 0, w, h); const s = 80 * o.u, off = (t * 24 * o.speed) % s; c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 1.5; for (let x = -s + off; x < w; x += s) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = -s + off; y < h; y += s) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } },
  checkerBg: (c, w, h, t, o) => { const s = 110 * o.u, off = (t * 40 * o.speed) % (s * 2); c.fillStyle = o.color || '#7c5cff'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,0.16)'; for (let y = -s * 2; y < h; y += s) for (let x = -s * 2; x < w + s; x += s) if (((Math.round(x / s) + Math.round(y / s)) & 1) === 0) c.fillRect(x + off, y + off, s, s); },
  hexBg: (c, w, h, t, o) => { c.fillStyle = o.color || '#0e1f3a'; c.fillRect(0, 0, w, h); const r = 60 * o.u, dx = r * 1.732, dy = r * 1.5; c.strokeStyle = 'rgba(124,243,255,0.25)'; c.lineWidth = 2; for (let row = -1; row < h / dy + 1; row++) for (let col = -1; col < w / dx + 1; col++) { const x = col * dx + (row & 1 ? dx / 2 : 0), y = row * dy, p = 0.5 + 0.5 * Math.sin(t * o.speed + row * 0.6 + col * 0.4); c.fillStyle = `rgba(124,243,255,${0.04 + 0.1 * p})`; c.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; c[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95); } c.closePath(); c.fill(); c.stroke(); } },
  trianglesBg: (c, w, h, t, o) => { c.fillStyle = o.color || '#2d1b69'; c.fillRect(0, 0, w, h); const s = 120 * o.u; for (let y = 0; y < h / s + 1; y++) for (let x = 0; x < w / s + 1; x++) for (let k = 0; k < 2; k++) { const p = 0.5 + 0.5 * Math.sin(t * 0.8 * o.speed + x * 0.7 + y * 0.9 + k * 2); c.fillStyle = `rgba(255,255,255,${0.03 + 0.13 * p})`; c.beginPath(); if (k) { c.moveTo(x * s, y * s + s); c.lineTo(x * s + s, y * s + s); c.lineTo(x * s + s, y * s); } else { c.moveTo(x * s, y * s); c.lineTo(x * s + s, y * s); c.lineTo(x * s, y * s + s); } c.fill(); } },
  zigzagBg: (c, w, h, t, o) => { c.fillStyle = o.color || '#ffe14d'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(0,0,0,0.12)'; c.lineWidth = 6 * o.u; const s = 40 * o.u; for (let y = -s; y < h + s; y += s * 1.6) { c.beginPath(); for (let x = -s; x < w + s; x += s) c[x > -s ? 'lineTo' : 'moveTo'](x + ((t * 30 * o.speed) % (s * 2)), y + ((Math.round(x / s) & 1) ? s * 0.5 : 0)); c.stroke(); } },
  memphis: (c, w, h, t, o) => { c.fillStyle = o.color || '#fff3d6'; c.fillRect(0, 0, w, h); for (let i = 0; i < 34; i++) { const x = (hs(i, 1) * w + Math.sin(t * 0.4 * o.speed + i) * 14) % w, y = (hs(i, 2) * h + Math.cos(t * 0.35 * o.speed + i) * 14) % h, s = (16 + 34 * hs(i, 3)) * o.u, col = PAL[i % PAL.length]; c.save(); c.translate(x, y); c.rotate(t * 0.3 * o.speed * (hs(i, 4) - 0.5) + i); c.fillStyle = col; c.strokeStyle = col; c.lineWidth = 5 * o.u; const k = i % 5; if (k === 0) { c.beginPath(); c.arc(0, 0, s / 2, 0, TAU); c.fill(); } else if (k === 1) { c.fillRect(-s / 2, -s / 2, s, s); } else if (k === 2) { c.beginPath(); c.moveTo(0, -s / 2); c.lineTo(s / 2, s / 2); c.lineTo(-s / 2, s / 2); c.closePath(); c.fill(); } else if (k === 3) { c.beginPath(); c.moveTo(-s, 0); for (let q = 1; q <= 4; q++) c.lineTo(-s + q * s / 2, q % 2 ? -s / 4 : s / 4); c.stroke(); } else { c.beginPath(); c.arc(0, 0, s / 2, 0, TAU); c.stroke(); } c.restore(); } },
  noiseBg: (c, w, h, t, o) => { c.fillStyle = o.color || '#262630'; c.fillRect(0, 0, w, h); OV.grain(c, w, h, t, { ...o, amount: 2.5 }); },
  paper: (c, w, h, t, o) => { c.fillStyle = o.color || '#f3ead7'; c.fillRect(0, 0, w, h); for (let i = 0; i < 1600; i++) { c.fillStyle = `rgba(120,90,50,${0.03 + 0.05 * hs(i, 3)})`; c.fillRect(hs(i, 1) * w, hs(i, 2) * h, 2 + hs(i, 4) * 3, 1); } const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.4, w / 2, h / 2, Math.hypot(w, h) * 0.6); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(90,60,20,0.25)'); c.fillStyle = g; c.fillRect(0, 0, w, h); },
  blueprint: (c, w, h, t, o) => { c.fillStyle = o.color || '#0f3b8f'; c.fillRect(0, 0, w, h); const s = 40 * o.u; c.strokeStyle = 'rgba(255,255,255,0.1)'; c.lineWidth = 1; for (let x = 0; x < w; x += s) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y < h; y += s) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = 2; for (let x = 0; x < w; x += s * 5) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y < h; y += s * 5) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } },
  sunburst: (c, w, h, t, o) => { c.fillStyle = o.color || '#ff9a3d'; c.fillRect(0, 0, w, h); c.save(); c.translate(w / 2, h / 2); c.rotate(t * 0.15 * o.speed); c.fillStyle = 'rgba(255,255,255,0.16)'; const n = 18, R = Math.hypot(w, h); for (let i = 0; i < n; i++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, i * TAU / n, i * TAU / n + TAU / n / 2); c.closePath(); c.fill(); } c.restore(); },
  gradientShift: (c, w, h, t, o) => { const a = t * 0.2 * o.speed, g = c.createLinearGradient(w / 2 + Math.cos(a) * w, h / 2 + Math.sin(a) * h, w / 2 - Math.cos(a) * w, h / 2 - Math.sin(a) * h); const base = o.color ? 260 : 0; g.addColorStop(0, hsl(base + 300 + t * 20 * o.speed, 80, 55)); g.addColorStop(1, hsl(base + 200 + t * 20 * o.speed, 80, 50)); c.fillStyle = g; c.fillRect(0, 0, w, h); },
  rainbowFlow: (c, w, h, t, o) => { const g = c.createLinearGradient(0, 0, w, h); for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, hsl(i * 60 + t * 40 * o.speed, 85, 58)); c.fillStyle = g; c.fillRect(0, 0, w, h); },
  lava: (c, w, h, t, o) => { c.fillStyle = o.color || '#3a0a5e'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'screen'; for (let i = 0; i < 7; i++) glow(c, w * (0.5 + 0.4 * Math.sin(t * (0.2 + i * 0.05) * o.speed + i * 1.3)), h * (0.5 + 0.45 * Math.cos(t * (0.17 + i * 0.04) * o.speed + i * 2.1)), Math.min(w, h) * (0.35 + 0.1 * (i % 3)), ['#ff3d6e', '#ff9a3d', '#ffd36b'][i % 3], 0.9); c.globalCompositeOperation = 'source-over'; },
  ringsBg: (c, w, h, t, o) => { c.fillStyle = o.color || '#12122b'; c.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { const p = ((t * 0.18 * o.speed + i / 9) % 1); c.strokeStyle = hsl(250 + i * 12, 80, 62, (1 - p) * 0.8); c.lineWidth = 6 * o.u; c.beginPath(); c.arc(w / 2, h / 2, p * Math.hypot(w, h) * 0.55, 0, TAU); c.stroke(); } },
  matrix: (c, w, h, t, o) => { c.fillStyle = '#020a04'; c.fillRect(0, 0, w, h); const s = 34 * o.u + 6, cols = Math.ceil(w / s); c.font = `${s}px monospace`; c.textAlign = 'center'; const chars = '01ABCDEFｱｲｳｴｵｶｷｸｹｺ가나다라마바사아자차카타파하'; for (let i = 0; i < cols; i++) { const sp = (0.5 + hs(i, 1)) * o.speed, len = 8 + Math.floor(hs(i, 2) * 14), head = ((t * sp * 6 + hs(i, 3) * 40) % (h / s + len)) ; for (let k = 0; k < len; k++) { const y = (head - k) * s; if (y < -s || y > h + s) continue; const ch = chars[Math.floor(hs(i * 31 + k, Math.floor(t * 4 + k)) * chars.length)]; c.fillStyle = k === 0 ? '#e6fff0' : rgba(o.color || '#2bff6a', 1 - k / len); c.fillText(ch, i * s + s / 2, y); } } c.textAlign = 'left'; },
  synthwave: (c, w, h, t, o) => { const g = c.createLinearGradient(0, 0, 0, h * 0.62); g.addColorStop(0, '#1a0b3d'); g.addColorStop(1, o.color || '#ff3d9a'); c.fillStyle = g; c.fillRect(0, 0, w, h); const sg = c.createLinearGradient(0, h * 0.25, 0, h * 0.58); sg.addColorStop(0, '#ffe14d'); sg.addColorStop(1, '#ff3d6e'); c.fillStyle = sg; c.beginPath(); c.arc(w / 2, h * 0.42, h * 0.17, 0, TAU); c.fill(); c.fillStyle = '#0b0420'; c.fillRect(0, h * 0.62, w, h * 0.38); c.strokeStyle = '#ff3dd9'; c.lineWidth = 2 * o.u + 1; for (let i = -12; i <= 12; i++) { c.beginPath(); c.moveTo(w / 2 + i * w * 0.02, h * 0.62); c.lineTo(w / 2 + i * w * 0.2, h); c.stroke(); } for (let i = 0; i < 9; i++) { const p = ((i + t * 0.6 * o.speed) % 9) / 9, y = h * 0.62 + p * p * h * 0.38; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } },
  diagBands: (c, w, h, t, o) => { c.fillStyle = o.color || '#ff3d6e'; c.fillRect(0, 0, w, h); const s = 140 * o.u, off = (t * 60 * o.speed) % (s * 2); c.save(); c.rotate(0.6); for (let x = -h * 2 - off; x < w * 2; x += s * 2) { c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(x, -h * 2, s, h * 5); } c.restore(); },
  confettiBg: (c, w, h, t, o) => { c.fillStyle = o.color || '#3d4cff'; c.fillRect(0, 0, w, h); OV.confetti(c, w, h, t, { ...o, color: null }); },
};

// ---------- 목록 ----------
const L = (id, name, cat, extra = {}) => ({ id, name, cat, ...extra });
export const OVERLAYS = [
  L('confetti', '색종이', '파티클'), L('snow', '눈', '파티클', { color: true }), L('snowstorm', '눈보라', '파티클'), L('rain', '비', '파티클', { color: true }), L('heavyrain', '폭우', '파티클'),
  L('hearts', '하트 날리기', '파티클', { color: true }), L('stars', '반짝이는 별', '파티클', { color: true }), L('sparkle', '글리터', '파티클', { color: true }), L('bubbles', '비눗방울', '파티클'),
  L('fireflies', '반딧불이', '파티클', { color: true }), L('leaves', '낙엽', '파티클'), L('petals', '벚꽃잎', '파티클', { color: true }), L('embers', '불꽃 입자', '파티클', { color: true }),
  L('bokeh', '보케', '파티클'), L('dust', '먼지', '파티클', { color: true }), L('notes', '음표', '파티클', { color: true }), L('meteors', '별똥별', '파티클', { color: true }),
  L('fireworks', '불꽃놀이', '파티클', { color: true }), L('lightning', '번개', '파티클', { color: true }), L('balloons', '풍선', '파티클'),
  L('leakWarm', '빛 번짐 (따뜻)', '빛·필름', { blend: 'screen' }), L('leakCool', '빛 번짐 (차갑게)', '빛·필름', { blend: 'screen' }), L('leakRainbow', '무지개 빛', '빛·필름', { blend: 'screen' }),
  L('flare', '렌즈 플레어', '빛·필름', { blend: 'screen', color: true }), L('rays', '빛줄기', '빛·필름', { blend: 'screen', color: true }), L('grain', '필름 노이즈', '빛·필름'), L('scratches', '필름 스크래치', '빛·필름'),
  L('vhs', 'VHS 노이즈', '빛·필름'), L('scanlines', '주사선', '빛·필름'), L('flicker', '깜빡임', '빛·필름'), L('vignette', '비네팅', '빛·필름', { color: true }),
  L('strobe', '스트로브', '빛·필름', { color: true }), L('pulseGlow', '맥박 빛', '빛·필름', { color: true }), L('filmBurn', '필름 번', '빛·필름', { blend: 'screen' }),
  L('letterbox', '시네마 바', '프레임·화면', { color: true }), L('rec', '캠코더 REC', '프레임·화면'), L('viewfinder', '뷰파인더', '프레임·화면'), L('borderGlow', '테두리 빛', '프레임·화면', { color: true }),
  L('speedlines', '집중선', '기하·그래픽', { color: true }), L('equalizer', '이퀄라이저', '기하·그래픽', { color: true }), L('circlesPulse', '퍼지는 원', '기하·그래픽', { color: true }),
  L('gridPulse', '격자 빛', '기하·그래픽', { color: true }), L('waveLines', '물결선', '기하·그래픽', { color: true }), L('radar', '레이더', '기하·그래픽', { color: true }),
  L('zigzag', '지그재그', '기하·그래픽', { color: true }), L('halftone', '하프톤 점', '기하·그래픽', { color: true }),
];
export const BACKGROUNDS = [
  L('aurora', '오로라', '자연·빛', { color: true }), L('meshFlow', '메시 그라데이션', '그라데이션', { color: true }), L('gradientShift', '흐르는 그라데이션', '그라데이션', { color: true }), L('rainbowFlow', '무지개 흐름', '그라데이션'),
  L('lava', '용암 램프', '그라데이션', { color: true }), L('plasma', '플라스마', '그라데이션', { color: true }), L('starfield', '우주 별', '자연·빛', { color: true }), L('bubblesBg', '물속 방울', '자연·빛', { color: true }),
  L('wavesBg', '파도', '자연·빛', { color: true }), L('sunburst', '햇살', '자연·빛', { color: true }),
  L('stripes', '사선 줄무늬', '패턴', { color: true }), L('dotsBg', '물방울 무늬', '패턴', { color: true }), L('gridBg', '격자', '패턴', { color: true }), L('checkerBg', '체크', '패턴', { color: true }),
  L('hexBg', '벌집', '패턴', { color: true }), L('trianglesBg', '삼각형', '패턴', { color: true }), L('zigzagBg', '지그재그', '패턴', { color: true }), L('memphis', '멤피스', '패턴', { color: true }),
  L('diagBands', '사선 띠', '패턴', { color: true }), L('confettiBg', '색종이 배경', '패턴', { color: true }),
  L('noiseBg', '노이즈', '질감', { color: true }), L('paper', '종이', '질감', { color: true }), L('blueprint', '청사진', '질감', { color: true }),
  L('ringsBg', '퍼지는 고리', '테크·레트로', { color: true }), L('matrix', '디지털 비', '테크·레트로', { color: true }), L('synthwave', '신스웨이브', '테크·레트로', { color: true }),
];
export const PROC_BY_ID = Object.fromEntries([...OVERLAYS.map(x => [x.id, { ...x, kind: 'overlay' }]), ...BACKGROUNDS.map(x => [x.id, { ...x, kind: 'bg' }])]);

// c: 캔버스 컨텍스트 (0,0이 왼쪽 위), o: {color, amount, speed, seed, u}
export function drawProc(c, id, w, h, t, o = {}) {
  const fn = OV[id] || BG[id]; if (!fn) return;
  const opt = { color: o.color || null, amount: o.amount ?? 1, speed: o.speed ?? 1, seed: o.seed ?? 0, u: o.u ?? Math.min(w, h) / 1080 };
  c.save(); try { fn(c, w, h, t, opt); } finally { c.restore(); }
}
