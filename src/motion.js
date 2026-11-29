// 움직임 모음: 나타나기·사라지기 애니메이션, 계속 움직이기, 켄 번스, 전환 효과, 가려졌다 드러나는 모양
import { clamp } from './ui.js';

const PI = Math.PI, TAU = PI * 2;
const ease = p => 1 - Math.pow(1 - p, 3);
const easeIO = p => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const back = p => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); };
const bounce = p => { const n = 7.5625, d = 2.75; if (p < 1 / d) return n * p * p; if (p < 2 / d) return n * (p -= 1.5 / d) * p + 0.75; if (p < 2.5 / d) return n * (p -= 2.25 / d) * p + 0.9375; return n * (p -= 2.625 / d) * p + 0.984375; };
const elastic = p => (p === 0 || p === 1 ? p : Math.pow(2, -10 * p) * Math.sin((p * 10 - 0.75) * (TAU / 3)) + 1);
const hs = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

// ---------- 나타나기 / 사라지기 (사라질 때는 같은 동작을 거꾸로 재생) ----------
const A = (id, name, cat) => [id, name, cat];
export const ANIM_LIST = [
  A('none', '없음', '기본'),
  A('fade', '페이드', '기본'), A('riseFade', '떠오르기', '기본'), A('fallFade', '내려앉기', '기본'), A('zoomIn', '확대', '기본'), A('zoomOut', '축소', '기본'), A('pop', '톡 튀기', '기본'),
  A('rubber', '고무줄', '기본'), A('blur', '흐림', '기본'), A('stretchX', '가로 늘이기', '기본'), A('stretchY', '세로 늘이기', '기본'),
  A('slideL', '왼쪽에서', '슬라이드'), A('slideR', '오른쪽에서', '슬라이드'), A('slideU', '위에서', '슬라이드'), A('slideD', '아래에서', '슬라이드'),
  A('nudgeL', '살짝 왼쪽에서', '슬라이드'), A('nudgeR', '살짝 오른쪽에서', '슬라이드'), A('nudgeU', '살짝 위에서', '슬라이드'), A('nudgeD', '살짝 아래에서', '슬라이드'),
  A('elasticL', '탄성 왼쪽', '슬라이드'), A('elasticR', '탄성 오른쪽', '슬라이드'), A('whipL', '휙 왼쪽', '슬라이드'), A('whipR', '휙 오른쪽', '슬라이드'),
  A('spin', '회전하며', '회전·입체'), A('flip', '가로 뒤집기', '회전·입체'), A('flipY', '세로 뒤집기', '회전·입체'), A('cardIn', '카드 넘기기', '회전·입체'), A('tumble', '굴러오기', '회전·입체'), A('spiral', '소용돌이', '회전·입체'), A('swingIn', '그네', '회전·입체'),
  A('bounce', '통통', '바운스'), A('dropIn', '떨어지기', '바운스'), A('jelly', '젤리', '바운스'), A('boing', '띠용', '바운스'),
  A('glitch', '글리치', '효과'), A('flicker', '네온 깜빡', '효과'), A('shakeIn', '흔들며', '효과'), A('strobe', '번쩍', '효과'),
  A('wipeL', '닦기 →', '드러내기'), A('wipeR', '닦기 ←', '드러내기'), A('wipeU', '닦기 ↑', '드러내기'), A('wipeD', '닦기 ↓', '드러내기'), A('circle', '원형', '드러내기'), A('diamond', '마름모', '드러내기'),
  A('clock', '시계 방향', '드러내기'), A('barnV', '문 열기 ↔', '드러내기'), A('barnH', '문 열기 ↕', '드러내기'), A('blindsH', '가로 블라인드', '드러내기'), A('blindsV', '세로 블라인드', '드러내기'),
  A('checker', '체크 무늬', '드러내기'), A('mosaic', '모자이크', '드러내기'), A('star', '별 모양', '드러내기'), A('heart', '하트 모양', '드러내기'), A('hex', '육각형', '드러내기'), A('zigzag', '지그재그', '드러내기'),
];
const REVEALS = new Set(['wipeL', 'wipeR', 'wipeU', 'wipeD', 'circle', 'diamond', 'clock', 'barnV', 'barnH', 'blindsH', 'blindsV', 'checker', 'mosaic', 'star', 'heart', 'hex', 'zigzag', 'wipeTL', 'wipeTR', 'wipeBL', 'wipeBR', 'slash']);

function applyIn(r, type, p, W, H, lt) {
  p = clamp(p, 0, 1); const e = ease(p);
  if (REVEALS.has(type)) { r.reveal = { type, p: e }; return; }
  switch (type) {
    case 'fade': r.alpha *= p; break;
    case 'riseFade': r.dy += (1 - e) * H * 0.08; r.alpha *= p; break;
    case 'fallFade': r.dy += -(1 - e) * H * 0.08; r.alpha *= p; break;
    case 'zoomIn': r.s *= 0.3 + 0.7 * e; r.alpha *= p; break;
    case 'zoomOut': r.s *= 1 + (1 - e) * 0.8; r.alpha *= p; break;
    case 'pop': r.s *= Math.max(0, back(p)); break;
    case 'rubber': r.s *= Math.max(0, elastic(p)); break;
    case 'blur': r.blur += (1 - p) * 40; r.alpha *= p; break;
    case 'stretchX': r.sx *= Math.max(0.01, e); r.alpha *= Math.min(1, p * 3); break;
    case 'stretchY': r.sy *= Math.max(0.01, e); r.alpha *= Math.min(1, p * 3); break;
    case 'slideL': r.dx += -(1 - e) * W; break;
    case 'slideR': r.dx += (1 - e) * W; break;
    case 'slideU': r.dy += -(1 - e) * H; break;
    case 'slideD': r.dy += (1 - e) * H; break;
    case 'nudgeL': r.dx += -(1 - e) * W * 0.12; r.alpha *= p; break;
    case 'nudgeR': r.dx += (1 - e) * W * 0.12; r.alpha *= p; break;
    case 'nudgeU': r.dy += -(1 - e) * H * 0.12; r.alpha *= p; break;
    case 'nudgeD': r.dy += (1 - e) * H * 0.12; r.alpha *= p; break;
    case 'elasticL': r.dx += -(1 - elastic(p)) * W * 0.7; r.alpha *= Math.min(1, p * 4); break;
    case 'elasticR': r.dx += (1 - elastic(p)) * W * 0.7; r.alpha *= Math.min(1, p * 4); break;
    case 'whipL': r.dx += -(1 - e) * W * 1.1; r.blur += (1 - e) * 26; break;
    case 'whipR': r.dx += (1 - e) * W * 1.1; r.blur += (1 - e) * 26; break;
    case 'spin': r.r += -(1 - e) * 360; r.s *= Math.max(0.01, e); break;
    case 'flip': r.sx *= Math.max(0.01, e); break;
    case 'flipY': r.sy *= Math.max(0.01, e); break;
    case 'cardIn': r.r += -(1 - e) * 14; r.dx += (1 - e) * W * 0.5; r.alpha *= Math.min(1, p * 2.5); break;
    case 'tumble': r.r += -(1 - e) * 540; r.dx += -(1 - e) * W * 0.6; r.alpha *= Math.min(1, p * 3); break;
    case 'spiral': r.r += (1 - e) * 360; r.s *= Math.max(0.01, e); r.dx += (1 - e) * W * 0.2; r.alpha *= Math.min(1, p * 2); break;
    case 'swingIn': r.r += Math.sin((1 - p) * 5) * (1 - p) * 30; r.dy += -(1 - e) * H * 0.3; r.alpha *= Math.min(1, p * 3); break;
    case 'bounce': r.dy += -(1 - bounce(p)) * H * 0.6; break;
    case 'dropIn': r.dy += -(1 - bounce(p)) * H * 0.9; r.alpha *= Math.min(1, p * 5); break;
    case 'jelly': r.s *= 1 + Math.sin(p * 14) * (1 - p) * 0.35; r.alpha *= Math.min(1, p * 4); break;
    case 'boing': r.sx *= 1 + Math.sin(p * 12) * (1 - p) * 0.3; r.sy *= 1 - Math.sin(p * 12) * (1 - p) * 0.3; r.alpha *= Math.min(1, p * 4); break;
    case 'glitch': { const f = Math.floor(lt * 30); if (p < 1) { r.dx += (hs(f, 1) - 0.5) * W * 0.08 * (1 - p); r.alpha *= hs(f, 2) > 0.3 * (1 - p) ? 1 : 0.2; r.tint = r.tint || (hs(f, 3) > 0.6 ? { c: hs(f, 4) > 0.5 ? '#00ffff' : '#ff00ff', a: 0.35 * (1 - p) } : null); } break; }
    case 'flicker': r.alpha *= p < 1 ? (hs(Math.floor(lt * 20), 5) > 1 - p ? 1 : 0.1) : 1; break;
    case 'shakeIn': r.dx += Math.sin(lt * 80) * W * 0.02 * (1 - p); r.dy += Math.cos(lt * 70) * H * 0.02 * (1 - p); r.alpha *= Math.min(1, p * 3); break;
    case 'strobe': r.alpha *= p < 1 ? (Math.floor(lt * 14) % 2 ? 1 : 0.15) : 1; break;
  }
}

// ---------- 계속 움직이기 ----------
export const LOOP_LIST = [
  A('none', '없음', ''), A('pulse', '두근두근', ''), A('heart', '심장 박동', ''), A('float', '둥실둥실', ''), A('bob', '좌우로 까딱', ''), A('spin', '빙글빙글', ''), A('swing', '시계추', ''),
  A('shake', '흔들흔들', ''), A('blink', '깜빡깜빡', ''), A('rubberband', '고무줄', ''), A('jello', '젤로', ''), A('wobble', '뒤뚱뒤뚱', ''), A('tada', '짜잔', ''),
  A('orbit', '동그랗게 돌기', ''), A('breath', '숨쉬기', ''), A('flickerLoop', '네온 깜빡', ''), A('drift', '둥둥 떠다니기', ''), A('hover3d', '입체 흔들기', ''),
];
function applyLoop(r, type, lt, u) {
  switch (type) {
    case 'pulse': r.s *= 1 + 0.06 * Math.sin(lt * TAU); break;
    case 'float': r.dy += Math.sin(lt * PI) * u * 0.025; break;
    case 'bob': r.dx += Math.sin(lt * PI * 1.5) * u * 0.02; break;
    case 'spin': r.r += lt * 90; break;
    case 'shake': r.dx += Math.sin(lt * 47) * u * 0.008; r.dy += Math.cos(lt * 39) * u * 0.006; break;
    case 'swing': r.r += Math.sin(lt * TAU * 0.6) * 10; break;
    case 'blink': r.alpha *= 0.55 + 0.45 * Math.cos(lt * TAU); break;
    case 'heart': { const q = lt % 1; r.s *= 1 + (q < 0.15 ? q / 0.15 : q < 0.3 ? (0.3 - q) / 0.15 : 0) * 0.12; break; }
    case 'rubberband': { const q = (lt % 1.4) / 1.4, w = Math.sin(q * TAU * 2) * Math.exp(-q * 3) * 0.25; r.sx *= 1 + w; r.sy *= 1 - w * 0.8; break; }
    case 'jello': { const q = (lt % 1.6) / 1.6, w = Math.sin(q * TAU * 3) * Math.exp(-q * 3.5); r.sx *= 1 + w * 0.15; r.sy *= 1 - w * 0.15; r.r += w * 4; break; }
    case 'wobble': { const q = (lt % 1.5) / 1.5, w = Math.exp(-q * 3) * Math.sin(q * TAU * 2.5); r.dx += w * u * 0.04; r.r += w * 8; break; }
    case 'tada': { const q = (lt % 1.6) / 1.6, w = q < 0.5 ? Math.sin(q * TAU * 3) * (1 - q * 2) : 0; r.s *= 1 + (q < 0.5 ? 0.08 * (1 - q * 2) : 0); r.r += w * 7; break; }
    case 'orbit': r.dx += Math.cos(lt * 2) * u * 0.03; r.dy += Math.sin(lt * 2) * u * 0.03; break;
    case 'breath': r.s *= 1 + 0.04 * Math.sin(lt * 1.3); r.alpha *= 0.9 + 0.1 * Math.sin(lt * 1.3); break;
    case 'flickerLoop': r.alpha *= hs(Math.floor(lt * 14), 8) > 0.12 ? 1 : 0.25; break;
    case 'drift': r.dx += Math.sin(lt * 0.9) * u * 0.03; r.dy += Math.sin(lt * 1.3 + 1) * u * 0.02; r.r += Math.sin(lt * 0.7) * 3; break;
    case 'hover3d': r.sx *= 1 + 0.12 * Math.sin(lt * 2); r.r += Math.sin(lt * 1.2) * 4; break;
  }
}

// ---------- 켄 번스 (사진·영상이 천천히 움직이는 카메라) ----------
export const KB_LIST = [
  A('none', '없음', ''), A('zoomIn', '천천히 확대', ''), A('zoomOut', '천천히 축소', ''), A('panL', '왼→오 이동', ''), A('panR', '오→왼 이동', ''), A('panU', '위로 이동', ''), A('panD', '아래로 이동', ''),
  A('zoomPanL', '확대하며 왼쪽', ''), A('zoomPanR', '확대하며 오른쪽', ''), A('diagUp', '대각선 위로', ''), A('diagDown', '대각선 아래로', ''), A('punch', '펀치 인', ''),
];
function applyKb(r, type, q, W, H) {
  switch (type) {
    case 'zoomIn': r.s *= 1 + 0.25 * q; break;
    case 'zoomOut': r.s *= 1.25 - 0.25 * q; break;
    case 'panL': r.s *= 1.2; r.dx += (0.5 - q) * W * 0.16; break;
    case 'panR': r.s *= 1.2; r.dx += (q - 0.5) * W * 0.16; break;
    case 'panU': r.s *= 1.2; r.dy += (0.5 - q) * H * 0.16; break;
    case 'panD': r.s *= 1.2; r.dy += (q - 0.5) * H * 0.16; break;
    case 'zoomPanL': r.s *= 1.1 + 0.2 * q; r.dx += (0.5 - q) * W * 0.1; break;
    case 'zoomPanR': r.s *= 1.1 + 0.2 * q; r.dx += (q - 0.5) * W * 0.1; break;
    case 'diagUp': r.s *= 1.2; r.dx += (q - 0.5) * W * 0.12; r.dy += (0.5 - q) * H * 0.12; break;
    case 'diagDown': r.s *= 1.2; r.dx += (0.5 - q) * W * 0.12; r.dy += (q - 0.5) * H * 0.12; break;
    case 'punch': r.s *= 1 + 0.3 * ease(Math.min(1, q * 4)); break;
  }
}

export function animState(c, lt, W, H, tail = false) {
  const r = { dx: 0, dy: 0, s: 1, sx: 1, sy: 1, r: 0, alpha: 1, blur: 0, reveal: null, tint: null, pix: 0 };
  if (c.animIn && c.animIn !== 'none' && c.animInDur > 0 && lt < c.animInDur) applyIn(r, c.animIn, lt / c.animInDur, W, H, lt);
  if (!tail && c.animOut && c.animOut !== 'none' && c.animOutDur > 0 && lt > c.dur - c.animOutDur) applyIn(r, c.animOut, (c.dur - lt) / c.animOutDur, W, H, lt);
  const u = Math.min(W, H);
  if (c.loop && c.loop !== 'none') applyLoop(r, c.loop, lt, u);
  if (c.kb && c.kb !== 'none' && c.dur > 0) applyKb(r, c.kb, clamp(lt / c.dur, 0, 1), W, H);
  return r;
}

// ---------- 전환 효과 ----------
const T = (id, name, cat) => ({ id, name, cat });
export const TRANSITIONS = [
  T('fade', '크로스 페이드', '페이드'), T('dipBlack', '검정으로 사라졌다가', '페이드'), T('dipWhite', '하양으로 번쩍', '페이드'), T('blurFade', '흐려지며 전환', '페이드'), T('filmBurn', '필름 번', '페이드'), T('dipPink', '분홍빛 전환', '페이드'),
  T('slideL', '왼쪽에서 덮기', '밀기·슬라이드'), T('slideR', '오른쪽에서 덮기', '밀기·슬라이드'), T('slideU', '위에서 덮기', '밀기·슬라이드'), T('slideD', '아래에서 덮기', '밀기·슬라이드'),
  T('pushL', '왼쪽으로 밀기', '밀기·슬라이드'), T('pushR', '오른쪽으로 밀기', '밀기·슬라이드'), T('pushU', '위로 밀기', '밀기·슬라이드'), T('pushD', '아래로 밀기', '밀기·슬라이드'),
  T('whipL', '휙 지나가기 ←', '밀기·슬라이드'), T('whipR', '휙 지나가기 →', '밀기·슬라이드'), T('elastic', '탄성 슬라이드', '밀기·슬라이드'), T('bounceIn', '통통 내려오기', '밀기·슬라이드'),
  T('wipeL', '닦기 →', '닦기·모양'), T('wipeR', '닦기 ←', '닦기·모양'), T('wipeU', '닦기 ↑', '닦기·모양'), T('wipeD', '닦기 ↓', '닦기·모양'),
  T('wipeTL', '대각선 닦기 ↘', '닦기·모양'), T('wipeTR', '대각선 닦기 ↙', '닦기·모양'), T('clock', '시계 방향', '닦기·모양'), T('circle', '원형 열기', '닦기·모양'), T('diamond', '마름모 열기', '닦기·모양'),
  T('star', '별 모양 열기', '닦기·모양'), T('heart', '하트 열기', '닦기·모양'), T('hex', '육각형 열기', '닦기·모양'), T('barnV', '문 열기 ↔', '닦기·모양'), T('barnH', '문 열기 ↕', '닦기·모양'),
  T('blindsH', '가로 블라인드', '닦기·모양'), T('blindsV', '세로 블라인드', '닦기·모양'), T('checker', '체크 무늬', '닦기·모양'), T('mosaic', '모자이크 조각', '닦기·모양'), T('zigzag', '지그재그', '닦기·모양'), T('slash', '사선 줄무늬', '닦기·모양'),
  T('zoomIn', '확대하며 통과', '줌·회전'), T('zoomOut', '축소하며 나타나기', '줌·회전'), T('spinIn', '회전하며 나타나기', '줌·회전'), T('spinZoom', '소용돌이 줌', '줌·회전'), T('zoomBlur', '줌 블러', '줌·회전'),
  T('flipH', '가로 뒤집기', '입체'), T('flipV', '세로 뒤집기', '입체'), T('cubeL', '큐브 회전 ←', '입체'), T('cubeR', '큐브 회전 →', '입체'), T('door', '문 열기 입체', '입체'),
  T('glitch', '글리치', '효과'), T('pixelate', '픽셀 모자이크', '효과'), T('shake', '흔들며 전환', '효과'), T('flicker', '깜빡이며 전환', '효과'), T('rgb', '색 분리 번쩍', '효과'),
];
export const TRANS_BY_ID = Object.fromEntries(TRANSITIONS.map(x => [x.id, x]));

// r: 애니메이션 결과에 합침. p: 전환 진행(0→1), out: 나가는 쪽(앞 클립)인지
export function applyTransition(r, type, p, out, W, H, lt = 0) {
  p = clamp(p, 0, 1); const e = ease(p), io = easeIO(p), f = Math.floor(p * 24);
  const dip = (col) => { if (out) { if (p < 0.5) r.tint = { c: col, a: Math.min(1, p * 2) }; else r.alpha = 0; } else { if (p < 0.5) r.alpha = 0; else r.tint = { c: col, a: Math.max(0, 2 - p * 2) }; } };
  if (REVEALS.has(type)) { if (!out) r.reveal = { type, p: io }; return; }
  switch (type) {
    case 'fade': if (!out) r.alpha *= e; break;
    case 'dipBlack': dip('#000000'); break;
    case 'dipWhite': dip('#ffffff'); break;
    case 'dipPink': dip('#ff7ad9'); break;
    case 'blurFade': if (out) { r.blur += e * 30; r.alpha *= 1 - e * 0.2; } else { r.blur += (1 - e) * 30; r.alpha *= e; } break;
    case 'filmBurn': if (out) r.tint = { c: '#ff6a1f', a: Math.min(1, p * 1.6) * 0.9 }; else { r.alpha *= e; r.tint = { c: '#ff9a3d', a: (1 - p) * 0.8 }; } break;
    case 'slideL': if (!out) r.dx += -(1 - e) * W; break;
    case 'slideR': if (!out) r.dx += (1 - e) * W; break;
    case 'slideU': if (!out) r.dy += -(1 - e) * H; break;
    case 'slideD': if (!out) r.dy += (1 - e) * H; break;
    case 'pushL': r.dx += out ? -io * W : (1 - io) * W; break;
    case 'pushR': r.dx += out ? io * W : -(1 - io) * W; break;
    case 'pushU': r.dy += out ? -io * H : (1 - io) * H; break;
    case 'pushD': r.dy += out ? io * H : -(1 - io) * H; break;
    case 'whipL': r.dx += out ? -io * W * 1.2 : (1 - io) * W * 1.2; r.blur += Math.sin(p * PI) * 30; break;
    case 'whipR': r.dx += out ? io * W * 1.2 : -(1 - io) * W * 1.2; r.blur += Math.sin(p * PI) * 30; break;
    case 'elastic': if (!out) r.dx += (1 - elastic(p)) * W * 0.9; break;
    case 'bounceIn': if (!out) r.dy += -(1 - bounce(p)) * H; break;
    case 'zoomIn': if (out) { r.s *= 1 + e * 1.6; r.alpha *= 1 - e; } else { r.s *= 0.6 + 0.4 * e; r.alpha *= e; } break;
    case 'zoomOut': if (out) { r.s *= 1 - e * 0.25; r.alpha *= 1 - e; } else { r.s *= 1 + (1 - e) * 1.2; r.alpha *= e; } break;
    case 'spinIn': if (!out) { r.r += -(1 - e) * 270; r.s *= Math.max(0.01, e); r.alpha *= Math.min(1, p * 2); } break;
    case 'spinZoom': if (out) { r.r += e * 120; r.s *= 1 + e * 1.2; r.alpha *= 1 - e; } else { r.r += -(1 - e) * 120; r.s *= 0.3 + 0.7 * e; r.alpha *= e; } break;
    case 'zoomBlur': if (out) { r.s *= 1 + e * 0.5; r.blur += e * 30; r.alpha *= 1 - e; } else { r.s *= 1.5 - 0.5 * e; r.blur += (1 - e) * 30; r.alpha *= e; } break;
    case 'flipH': if (out) { if (p < 0.5) r.sx *= Math.max(0.001, 1 - p * 2); else r.alpha = 0; } else { if (p < 0.5) r.alpha = 0; else r.sx *= Math.max(0.001, p * 2 - 1); } break;
    case 'flipV': if (out) { if (p < 0.5) r.sy *= Math.max(0.001, 1 - p * 2); else r.alpha = 0; } else { if (p < 0.5) r.alpha = 0; else r.sy *= Math.max(0.001, p * 2 - 1); } break;
    case 'cubeL': if (out) { r.sx *= Math.max(0.01, 1 - io); r.dx += -io * W * 0.5; } else { r.sx *= Math.max(0.01, io); r.dx += (1 - io) * W * 0.5; } break;
    case 'cubeR': if (out) { r.sx *= Math.max(0.01, 1 - io); r.dx += io * W * 0.5; } else { r.sx *= Math.max(0.01, io); r.dx += -(1 - io) * W * 0.5; } break;
    case 'door': if (out) { r.sx *= Math.max(0.01, 1 - io); r.dx += -io * W * 0.5; r.alpha *= 1 - io * 0.3; } else { r.alpha *= Math.min(1, p * 3); } break;
    case 'glitch': if (p > 0 && p < 1) { r.dx += (hs(f, 1) - 0.5) * W * 0.1; r.alpha *= out ? (hs(f, 2) > p ? 1 : 0.2) : (hs(f, 2) < p ? 1 : 0.2); r.tint = hs(f, 3) > 0.55 ? { c: hs(f, 4) > 0.5 ? '#00ffff' : '#ff00ff', a: 0.3 } : null; r.blur += hs(f, 5) > 0.7 ? 6 : 0; } break;
    case 'pixelate': if (out) { r.pix = Math.min(1, p * 2); if (p > 0.5) r.alpha = 0; } else { r.pix = Math.max(0, 1 - (p * 2 - 1)); if (p < 0.5) r.alpha = 0; } break;
    case 'shake': r.dx += Math.sin(p * 90) * W * 0.03 * (1 - p); r.dy += Math.cos(p * 80) * H * 0.02 * (1 - p); if (!out) r.alpha *= e; break;
    case 'flicker': if (out) r.alpha *= hs(f, 6) > p ? 1 : 0; else r.alpha *= hs(f, 7) < p ? 1 : 0; break;
    case 'rgb': if (out) { r.tint = { c: '#ff0040', a: Math.min(1, p * 2) * 0.5 }; r.dx += -p * W * 0.03; if (p > 0.5) r.alpha = 0; } else { r.tint = { c: '#00c8ff', a: (1 - p) * 0.5 }; r.dx += (1 - p) * W * 0.03; if (p < 0.5) r.alpha = 0; } break;
  }
}

// ---------- 가려졌다 드러나는 모양 (클립 영역 안에서, 0,0이 가운데) ----------
export function applyReveal(ctx, rv, w, h) {
  const p = clamp(rv.p, 0, 1), x = -w / 2, y = -h / 2, R = Math.hypot(w, h) / 2;
  ctx.beginPath();
  switch (rv.type) {
    case 'wipeL': ctx.rect(x, y, w * p, h); break;
    case 'wipeR': ctx.rect(x + w * (1 - p), y, w * p, h); break;
    case 'wipeU': ctx.rect(x, y + h * (1 - p), w, h * p); break;
    case 'wipeD': ctx.rect(x, y, w, h * p); break;
    case 'wipeTL': { const d = p * (w + h); ctx.moveTo(x, y); ctx.lineTo(x + d, y); ctx.lineTo(x, y + d); ctx.closePath(); break; }
    case 'wipeTR': { const d = p * (w + h); ctx.moveTo(x + w, y); ctx.lineTo(x + w - d, y); ctx.lineTo(x + w, y + d); ctx.closePath(); break; }
    case 'wipeBL': { const d = p * (w + h); ctx.moveTo(x, y + h); ctx.lineTo(x + d, y + h); ctx.lineTo(x, y + h - d); ctx.closePath(); break; }
    case 'wipeBR': { const d = p * (w + h); ctx.moveTo(x + w, y + h); ctx.lineTo(x + w - d, y + h); ctx.lineTo(x + w, y + h - d); ctx.closePath(); break; }
    case 'circle': ctx.arc(0, 0, Math.max(0.01, p * R), 0, TAU); break;
    case 'diamond': { const d = p * (Math.abs(w) + Math.abs(h)) / 2; ctx.moveTo(0, -d); ctx.lineTo(d, 0); ctx.lineTo(0, d); ctx.lineTo(-d, 0); ctx.closePath(); break; }
    case 'clock': ctx.moveTo(0, 0); ctx.arc(0, 0, R, -PI / 2, -PI / 2 + Math.max(0.001, p) * TAU); ctx.closePath(); break;
    case 'barnV': ctx.rect(-w * p / 2, y, w * p, h); break;
    case 'barnH': ctx.rect(x, -h * p / 2, w, h * p); break;
    case 'blindsH': { const n = 8; for (let i = 0; i < n; i++) ctx.rect(x, y + i * h / n, w, Math.max(0.5, h / n * p)); break; }
    case 'blindsV': { const n = 10; for (let i = 0; i < n; i++) ctx.rect(x + i * w / n, y, Math.max(0.5, w / n * p), h); break; }
    case 'checker': { const n = 8, m = 5, cw = w / n, ch = h / m; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const lp = clamp(p * 1.7 - (i / n + j / m) * 0.35, 0, 1); if (lp > 0) { const ww = cw * lp, hh = ch * lp; ctx.rect(x + i * cw + (cw - ww) / 2, y + j * ch + (ch - hh) / 2, ww, hh); } } break; }
    case 'mosaic': { const n = 16, m = 9, cw = w / n, ch = h / m; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) if (hs(i * 31 + j * 7, 3) < p * 1.05) ctx.rect(x + i * cw - 0.5, y + j * ch - 0.5, cw + 1, ch + 1); break; }
    case 'star': { const r = p * R * 1.4; for (let i = 0; i < 10; i++) { const a = -PI / 2 + PI / 5 * i, rr = i % 2 ? r * 0.45 : r; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); break; }
    case 'heart': { const s = p * Math.max(w, h) * 1.6; ctx.moveTo(0, s * 0.35); ctx.bezierCurveTo(-s * 0.55, -s * 0.05, -s * 0.3, -s * 0.55, 0, -s * 0.22); ctx.bezierCurveTo(s * 0.3, -s * 0.55, s * 0.55, -s * 0.05, 0, s * 0.35); ctx.closePath(); break; }
    case 'hex': { const r = p * R * 1.15; for (let i = 0; i < 6; i++) { const a = PI / 6 + i * PI / 3; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); break; }
    case 'zigzag': { const n = 12, edge = x + w * p * 1.12 - w * 0.06, step = h / n; ctx.moveTo(x, y); ctx.lineTo(edge, y); for (let i = 1; i <= n; i++) ctx.lineTo(edge + (i % 2 ? w * 0.06 : -w * 0.06), y + i * step); ctx.lineTo(x, y + h); ctx.closePath(); break; }
    case 'slash': { const n = 8, sw = (w + h) / n; for (let i = 0; i < n; i++) { const x0 = x - h + i * sw, wd = sw * p; ctx.moveTo(x0, y + h); ctx.lineTo(x0 + wd, y + h); ctx.lineTo(x0 + wd + h, y); ctx.lineTo(x0 + h, y); ctx.closePath(); } break; }
    default: ctx.rect(x, y, w, h);
  }
  ctx.clip();
}

export const TEXT_ANIM_LIST = [
  A('none', '없음', '기본'), A('typewriter', '타자기', '나타나기'), A('words', '단어씩', '나타나기'), A('riseChars', '글자 떠오르기', '나타나기'), A('fadeChars', '글자 페이드', '나타나기'),
  A('popChars', '글자 톡', '나타나기'), A('dropChars', '글자 떨어지기', '나타나기'), A('flipChars', '글자 뒤집기', '나타나기'), A('blurChars', '글자 번지기', '나타나기'), A('scramble', '글자 섞였다 맞춰짐', '나타나기'),
  A('spinChars', '글자 회전', '나타나기'), A('zoomChars', '글자 줌', '나타나기'), A('slideChars', '글자 슬라이드', '나타나기'),
  A('wave', '물결', '계속'), A('rainbow', '무지개', '계속'), A('jelly', '젤리', '계속'), A('glow', '빛나기', '계속'), A('shakeChars', '덜덜', '계속'), A('strobeColor', '색 번쩍', '계속'),
  A('neonFlicker', '네온 깜빡', '계속'), A('heartbeat', '두근두근', '계속'), A('karaoke', '노래방 색칠', '계속'),
];
