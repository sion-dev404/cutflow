// 도형 · 화살표 · 말풍선 · 선 · 프레임 모음 (모두 코드로 그려서 파일이 필요 없어요)
const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function rrect(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
const poly = (ctx, pts) => { pts.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); ctx.closePath(); };
const ngon = (ctx, n, w, h, rot = -PI / 2) => { for (let i = 0; i < n; i++) { const a = rot + TAU * i / n; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * w / 2, Math.sin(a) * h / 2); } ctx.closePath(); };
const starP = (ctx, n, inner, w, h, rot = -PI / 2) => { for (let i = 0; i < n * 2; i++) { const a = rot + PI * i / n, r = i % 2 ? inner : 1; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * w / 2 * r, Math.sin(a) * h / 2 * r); } ctx.closePath(); };
const polar = (ctx, fn, w, h, steps = 180) => { for (let i = 0; i <= steps; i++) { const a = TAU * i / steps, r = fn(a); ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * w / 2 * r, Math.sin(a) * h / 2 * r); } ctx.closePath(); };
const heartP = (ctx, w, h, oy = 0) => { ctx.moveTo(0, h * 0.35 + oy); ctx.bezierCurveTo(-w * 0.55, -h * 0.05 + oy, -w * 0.3, -h * 0.55 + oy, 0, -h * 0.22 + oy); ctx.bezierCurveTo(w * 0.3, -h * 0.55 + oy, w * 0.55, -h * 0.05 + oy, 0, h * 0.35 + oy); ctx.closePath(); };

// id, 이름, 분류, 옵션 { w, h, line(선만 그림), dash }
const S = (id, name, cat, o = {}) => ({ id, name, cat, ...o });
export const SHAPE_LIST = [
  S('rect', '사각형', '기본'), S('round', '둥근 사각형', '기본'), S('pill', '알약', '기본', { w: 520, h: 200 }), S('circle', '원', '기본'), S('ellipse', '타원', '기본', { w: 520, h: 300 }), S('ring', '고리', '기본'),
  S('triangle', '삼각형', '기본'), S('rtriangle', '직각삼각형', '기본'), S('diamond', '마름모', '기본'), S('pentagon', '오각형', '기본'), S('hexagon', '육각형', '기본'), S('octagon', '팔각형', '기본'),
  S('parallelogram', '평행사변형', '기본', { w: 520, h: 300 }), S('trapezoid', '사다리꼴', '기본', { w: 520, h: 300 }), S('semicircle', '반원', '기본', { w: 520, h: 300 }), S('quarter', '부채꼴', '기본'), S('plus', '더하기', '기본'), S('minus', '빼기', '기본', { w: 520, h: 120 }),
  S('star', '별', '별·배지'), S('star4', '네 꼭지 별', '별·배지'), S('star6', '여섯 꼭지 별', '별·배지'), S('star8', '여덟 꼭지 별', '별·배지'), S('burst12', '폭발 12', '별·배지'), S('burst16', '폭발 16', '별·배지'), S('burst24', '폭발 24', '별·배지'),
  S('badge', '물결 배지', '별·배지'), S('seal', '인증 도장', '별·배지'), S('flower', '꽃 5장', '별·배지'), S('flower8', '꽃 8장', '별·배지'), S('clover', '네잎클로버', '별·배지'), S('gear', '톱니바퀴', '별·배지'), S('shield', '방패', '별·배지'),
  S('heart', '하트', '별·배지'), S('ticket', '티켓', '별·배지', { w: 560, h: 280 }), S('crown', '왕관', '별·배지', { w: 520, h: 360 }),
  S('arrow', '오른쪽 화살표', '화살표', { w: 500, h: 260 }), S('arrowL', '왼쪽 화살표', '화살표', { w: 500, h: 260 }), S('arrowU', '위 화살표', '화살표', { w: 260, h: 500 }), S('arrowD', '아래 화살표', '화살표', { w: 260, h: 500 }),
  S('doubleArrow', '양쪽 화살표', '화살표', { w: 560, h: 240 }), S('chevron', '꺾쇠 >', '화살표', { w: 300, h: 400 }), S('chevronL', '꺾쇠 <', '화살표', { w: 300, h: 400 }), S('pentArrow', '홈 화살표', '화살표', { w: 560, h: 240 }),
  S('curvedArrow', '곡선 화살표', '화살표', { w: 500, h: 360 }), S('uturn', '유턴 화살표', '화살표', { w: 360, h: 420 }), S('arrowLine', '화살표 선', '화살표', { w: 560, h: 160, line: true }), S('curveArrowLine', '곡선 화살표 선', '화살표', { w: 560, h: 300, line: true }),
  S('bubble', '말풍선', '말풍선', { w: 600, h: 380 }), S('bubbleR', '말풍선 (오른쪽)', '말풍선', { w: 600, h: 380 }), S('bubbleOval', '타원 말풍선', '말풍선', { w: 620, h: 420 }), S('cloudBubble', '구름 말풍선', '말풍선', { w: 620, h: 420 }),
  S('thought', '생각 말풍선', '말풍선', { w: 620, h: 460 }), S('shout', '외침 말풍선', '말풍선', { w: 640, h: 440 }), S('note', '메모지', '말풍선', { w: 480, h: 480 }), S('tag', '가격표', '말풍선', { w: 520, h: 300 }),
  S('ribbon', '리본', '말풍선', { w: 640, h: 220 }), S('banner', '배너', '말풍선', { w: 640, h: 200 }),
  S('lightning', '번개', '자연·기호'), S('moon', '달', '자연·기호'), S('drop', '물방울', '자연·기호'), S('cloud', '구름', '자연·기호', { w: 560, h: 360 }), S('sun', '해', '자연·기호'), S('leaf', '나뭇잎', '자연·기호'),
  S('check', '체크', '자연·기호'), S('cross', '엑스', '자연·기호'), S('pin', '위치 핀', '자연·기호', { w: 300, h: 420 }), S('bookmark', '북마크', '자연·기호', { w: 300, h: 420 }), S('speaker', '스피커', '자연·기호'), S('lock', '자물쇠', '자연·기호'),
  S('line', '직선', '선·장식', { w: 700, h: 60, line: true }), S('dashLine', '점선', '선·장식', { w: 700, h: 60, line: true, dash: [26, 22] }), S('dotLine', '점 줄', '선·장식', { w: 700, h: 60, line: true, dash: [1, 28] }),
  S('wavy', '물결선', '선·장식', { w: 700, h: 140, line: true }), S('zigzagLine', '지그재그 선', '선·장식', { w: 700, h: 140, line: true }), S('arcLine', '호', '선·장식', { w: 600, h: 300, line: true }),
  S('bracketL', '대괄호 [', '선·장식', { w: 160, h: 480, line: true }), S('bracketR', '대괄호 ]', '선·장식', { w: 160, h: 480, line: true }), S('brace', '중괄호', '선·장식', { w: 160, h: 480, line: true }),
  S('underline', '붓 밑줄', '선·장식', { w: 640, h: 90 }), S('scribble', '낙서 밑줄', '선·장식', { w: 640, h: 120, line: true }), S('spiral', '소용돌이', '선·장식', { w: 420, h: 420, line: true }), S('doubleLine', '이중선', '선·장식', { w: 700, h: 80 }),
  S('frame', '테두리', '프레임'), S('frameRound', '둥근 테두리', '프레임'), S('frameDouble', '이중 테두리', '프레임'), S('corners', '모서리 괄호', '프레임'), S('polaroid', '폴라로이드', '프레임'), S('filmstrip', '필름 띠', '프레임'),
  S('vignetteFrame', '둥근 창', '프레임'), S('progress', '진행 막대', '프레임', { w: 1920, h: 20 }),
];
export const SHAPE_META = Object.fromEntries(SHAPE_LIST.map(s => [s.id, s]));

export function shapePath(ctx, type, w, h, lt = 0, dur = 1) {
  const x = -w / 2, y = -h / 2, m = Math.min(w, h);
  ctx.beginPath();
  switch (type) {
    case 'rect': ctx.rect(x, y, w, h); break;
    case 'round': rrect(ctx, x, y, w, h, m * 0.18); break;
    case 'pill': rrect(ctx, x, y, w, h, m / 2); break;
    case 'circle': case 'ellipse': ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, TAU); break;
    case 'ring': ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, TAU); ctx.ellipse(0, 0, w * 0.34, h * 0.34, 0, TAU, 0, true); break;
    case 'triangle': poly(ctx, [[0, y], [w / 2, h / 2], [x, h / 2]]); break;
    case 'rtriangle': poly(ctx, [[x, y], [x, h / 2], [w / 2, h / 2]]); break;
    case 'diamond': poly(ctx, [[0, y], [w / 2, 0], [0, h / 2], [x, 0]]); break;
    case 'pentagon': ngon(ctx, 5, w, h); break;
    case 'hexagon': ngon(ctx, 6, w, h, 0); break;
    case 'octagon': ngon(ctx, 8, w, h, PI / 8); break;
    case 'parallelogram': poly(ctx, [[x + w * 0.22, y], [w / 2, y], [w / 2 - w * 0.22, h / 2], [x, h / 2]]); break;
    case 'trapezoid': poly(ctx, [[x + w * 0.2, y], [w / 2 - w * 0.2, y], [w / 2, h / 2], [x, h / 2]]); break;
    case 'semicircle': ctx.moveTo(x, h / 2); ctx.ellipse(0, h / 2, w / 2, h, 0, PI, TAU); ctx.closePath(); break;
    case 'quarter': ctx.moveTo(x, h / 2); ctx.lineTo(x, y); ctx.ellipse(x, h / 2, w, h, 0, -PI / 2, 0); ctx.closePath(); break;
    case 'plus': ctx.rect(x, -h * 0.17, w, h * 0.34); ctx.rect(-w * 0.17, y, w * 0.34, h); break;
    case 'minus': ctx.rect(x, -h * 0.17, w, h * 0.34); break;
    case 'star': starP(ctx, 5, 0.42, w, h); break;
    case 'star4': starP(ctx, 4, 0.28, w, h); break;
    case 'star6': starP(ctx, 6, 0.5, w, h); break;
    case 'star8': starP(ctx, 8, 0.55, w, h); break;
    case 'burst12': starP(ctx, 12, 0.78, w, h); break;
    case 'burst16': starP(ctx, 16, 0.82, w, h); break;
    case 'burst24': starP(ctx, 24, 0.88, w, h); break;
    case 'badge': polar(ctx, a => 0.9 + 0.1 * Math.cos(a * 12), w, h); break;
    case 'seal': polar(ctx, a => 0.92 + 0.08 * Math.cos(a * 24), w, h, 360); ctx.moveTo(w * 0.32, 0); ctx.ellipse(0, 0, w * 0.32, h * 0.32, 0, 0, TAU, true); break;
    case 'flower': polar(ctx, a => 0.35 + 0.65 * Math.abs(Math.cos(a * 2.5)), w, h, 240); break;
    case 'flower8': polar(ctx, a => 0.5 + 0.5 * Math.abs(Math.cos(a * 4)), w, h, 240); break;
    case 'clover': polar(ctx, a => 0.25 + 0.75 * Math.pow(Math.abs(Math.cos(a * 2)), 0.6), w, h, 240); break;
    case 'gear': { const n = 10; for (let i = 0; i < n; i++) { const a0 = TAU * i / n, st = TAU / n; [[0, 0.78], [0.15, 1], [0.45, 1], [0.6, 0.78]].forEach(([f, r], j) => { const aa = a0 + f * st; ctx[i === 0 && j === 0 ? 'moveTo' : 'lineTo'](Math.cos(aa) * w / 2 * r, Math.sin(aa) * h / 2 * r); }); } ctx.closePath(); ctx.moveTo(w * 0.2, 0); ctx.ellipse(0, 0, w * 0.2, h * 0.2, 0, 0, TAU, true); break; }
    case 'shield': ctx.moveTo(0, y); ctx.bezierCurveTo(w * 0.18, y + h * 0.12, w * 0.38, y + h * 0.14, w / 2, y + h * 0.12); ctx.lineTo(w / 2, h * 0.05); ctx.bezierCurveTo(w / 2, h * 0.32, w * 0.2, h * 0.45, 0, h / 2); ctx.bezierCurveTo(-w * 0.2, h * 0.45, -w / 2, h * 0.32, -w / 2, h * 0.05); ctx.lineTo(-w / 2, y + h * 0.12); ctx.bezierCurveTo(-w * 0.38, y + h * 0.14, -w * 0.18, y + h * 0.12, 0, y); ctx.closePath(); break;
    case 'heart': heartP(ctx, w, h); break;
    case 'ticket': { const r = h * 0.14; ctx.moveTo(x, y); ctx.lineTo(w / 2, y); ctx.lineTo(w / 2, -r); ctx.arc(w / 2, 0, r, -PI / 2, PI / 2, true); ctx.lineTo(w / 2, h / 2); ctx.lineTo(x, h / 2); ctx.lineTo(x, r); ctx.arc(x, 0, r, PI / 2, -PI / 2, true); ctx.closePath(); break; }
    case 'crown': poly(ctx, [[x, h / 2], [x, y + h * 0.15], [x + w * 0.25, y + h * 0.5], [0, y], [w / 2 - w * 0.25, y + h * 0.5], [w / 2, y + h * 0.15], [w / 2, h / 2]]); break;
    case 'arrow': poly(ctx, [[x, -h * 0.17], [w * 0.15, -h * 0.17], [w * 0.15, y], [w / 2, 0], [w * 0.15, h / 2], [w * 0.15, h * 0.17], [x, h * 0.17]]); break;
    case 'arrowL': poly(ctx, [[w / 2, -h * 0.17], [-w * 0.15, -h * 0.17], [-w * 0.15, y], [x, 0], [-w * 0.15, h / 2], [-w * 0.15, h * 0.17], [w / 2, h * 0.17]]); break;
    case 'arrowU': poly(ctx, [[-w * 0.17, h / 2], [-w * 0.17, -h * 0.15], [x, -h * 0.15], [0, y], [w / 2, -h * 0.15], [w * 0.17, -h * 0.15], [w * 0.17, h / 2]]); break;
    case 'arrowD': poly(ctx, [[-w * 0.17, y], [-w * 0.17, h * 0.15], [x, h * 0.15], [0, h / 2], [w / 2, h * 0.15], [w * 0.17, h * 0.15], [w * 0.17, y]]); break;
    case 'doubleArrow': poly(ctx, [[x, 0], [x + w * 0.2, y], [x + w * 0.2, -h * 0.17], [w / 2 - w * 0.2, -h * 0.17], [w / 2 - w * 0.2, y], [w / 2, 0], [w / 2 - w * 0.2, h / 2], [w / 2 - w * 0.2, h * 0.17], [x + w * 0.2, h * 0.17], [x + w * 0.2, h / 2]]); break;
    case 'chevron': poly(ctx, [[x, y], [x + w * 0.4, y], [w / 2, 0], [x + w * 0.4, h / 2], [x, h / 2], [x + w * 0.6, 0]]); break;
    case 'chevronL': poly(ctx, [[w / 2, y], [w / 2 - w * 0.4, y], [x, 0], [w / 2 - w * 0.4, h / 2], [w / 2, h / 2], [w / 2 - w * 0.6, 0]]); break;
    case 'pentArrow': poly(ctx, [[x, y], [w / 2 - w * 0.25, y], [w / 2, 0], [w / 2 - w * 0.25, h / 2], [x, h / 2]]); break;
    case 'curvedArrow': ctx.moveTo(x, h * 0.5); ctx.bezierCurveTo(x, y + h * 0.05, w * 0.1, y, w * 0.2, y + h * 0.06); ctx.lineTo(w * 0.2, y - h * 0.0); ctx.lineTo(w / 2, y + h * 0.3); ctx.lineTo(w * 0.2, y + h * 0.6); ctx.lineTo(w * 0.2, y + h * 0.42); ctx.bezierCurveTo(x + w * 0.2, y + h * 0.4, x + w * 0.2, y + h * 0.6, x + w * 0.22, h * 0.5); ctx.closePath(); break;
    case 'uturn': ctx.moveTo(x, h / 2); ctx.lineTo(x, -h * 0.1); ctx.bezierCurveTo(x, y, w * 0.2, y, w * 0.2, -h * 0.1); ctx.lineTo(w * 0.35, -h * 0.1); ctx.lineTo(w * 0.05, h * 0.2); ctx.lineTo(-w * 0.25, -h * 0.1); ctx.lineTo(-w * 0.1, -h * 0.1); ctx.bezierCurveTo(-w * 0.1, y + h * 0.2, w * 0.05, y + h * 0.2, w * 0.05, -h * 0.1); ctx.lineTo(x + w * 0.3, -h * 0.1); ctx.lineTo(x + w * 0.3, h / 2); ctx.closePath(); break;
    case 'arrowLine': ctx.moveTo(x, 0); ctx.lineTo(w / 2, 0); ctx.moveTo(w / 2 - h * 0.45, -h * 0.45); ctx.lineTo(w / 2, 0); ctx.lineTo(w / 2 - h * 0.45, h * 0.45); break;
    case 'curveArrowLine': ctx.moveTo(x, h / 2); ctx.quadraticCurveTo(0, y - h * 0.2, w / 2 - 20, y + h * 0.18); ctx.moveTo(w / 2 - 70, y + h * 0.02); ctx.lineTo(w / 2 - 12, y + h * 0.2); ctx.lineTo(w / 2 - 80, y + h * 0.3); break;
    case 'bubble': rrect(ctx, x, y, w, h * 0.78, m * 0.15); ctx.moveTo(x + w * 0.2, y + h * 0.74); ctx.lineTo(x + w * 0.14, h / 2); ctx.lineTo(x + w * 0.4, y + h * 0.74); ctx.closePath(); break;
    case 'bubbleR': rrect(ctx, x, y, w, h * 0.78, m * 0.15); ctx.moveTo(w / 2 - w * 0.2, y + h * 0.74); ctx.lineTo(w / 2 - w * 0.14, h / 2); ctx.lineTo(w / 2 - w * 0.4, y + h * 0.74); ctx.closePath(); break;
    case 'bubbleOval': ctx.ellipse(0, -h * 0.08, w / 2, h * 0.4, 0, 0, TAU); ctx.moveTo(-w * 0.18, h * 0.26); ctx.lineTo(-w * 0.3, h / 2); ctx.lineTo(w * 0.02, h * 0.3); ctx.closePath(); break;
    case 'cloudBubble': case 'thought': {
      const arcs = [[-0.28, 0.0, 0.26], [0, -0.12, 0.3], [0.28, -0.02, 0.26], [0.34, 0.14, 0.2], [0.08, 0.2, 0.28], [-0.2, 0.18, 0.24]];
      for (const [cx, cy, r] of arcs) { ctx.moveTo(cx * w + r * w * 0.6, cy * h - h * 0.08); ctx.ellipse(cx * w, cy * h - h * 0.08, r * w * 0.6, r * h * 0.8, 0, 0, TAU); }
      if (type === 'thought') { ctx.moveTo(-w * 0.2 + w * 0.05, h * 0.36); ctx.ellipse(-w * 0.2, h * 0.36, w * 0.05, h * 0.05, 0, 0, TAU); ctx.moveTo(-w * 0.28 + w * 0.03, h * 0.45); ctx.ellipse(-w * 0.28, h * 0.45, w * 0.03, h * 0.03, 0, 0, TAU); } else { ctx.moveTo(-w * 0.15, h * 0.2); ctx.lineTo(-w * 0.28, h * 0.46); ctx.lineTo(-w * 0.03, h * 0.24); ctx.closePath(); }
      break; }
    case 'shout': { const n = 16; for (let i = 0; i < n * 2; i++) { const a = -PI / 2 + PI * i / n, r = i % 2 ? 0.72 : 1; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * w / 2 * r * (1 + 0.05 * Math.sin(i * 7)), Math.sin(a) * h / 2 * r); } ctx.closePath(); break; }
    case 'note': poly(ctx, [[x, y], [w / 2, y], [w / 2, h / 2 - w * 0.2], [w / 2 - w * 0.2, h / 2], [x, h / 2]]); ctx.moveTo(w / 2 - w * 0.2, h / 2); ctx.lineTo(w / 2 - w * 0.2, h / 2 - w * 0.2); ctx.lineTo(w / 2, h / 2 - w * 0.2); break;
    case 'tag': poly(ctx, [[x + w * 0.2, y], [w / 2, y], [w / 2, h / 2], [x + w * 0.2, h / 2], [x, 0]]); ctx.moveTo(x + w * 0.2 + h * 0.09, 0); ctx.ellipse(x + w * 0.2, 0, h * 0.09, h * 0.09, 0, 0, TAU, true); break;
    case 'ribbon': poly(ctx, [[x, y + h * 0.1], [x + w * 0.12, y + h * 0.1], [x + w * 0.12, y + h * 0.78], [x + w * 0.04, y + h * 0.78], [x + w * 0.02, h / 2], [x + w * 0.12, y + h * 0.7]]); poly(ctx, [[w / 2, y + h * 0.1], [w / 2 - w * 0.12, y + h * 0.1], [w / 2 - w * 0.12, y + h * 0.78], [w / 2 - w * 0.04, y + h * 0.78]]); ctx.rect(x + w * 0.1, y, w * 0.8, h * 0.72); break;
    case 'banner': poly(ctx, [[x, y], [w / 2, y], [w / 2 - w * 0.05, 0], [w / 2, h / 2], [x, h / 2], [x + w * 0.05, 0]]); break;
    case 'lightning': poly(ctx, [[w * 0.12, y], [x + w * 0.18, h * 0.05], [-w * 0.02, h * 0.05], [-w * 0.14, h / 2], [w / 2 - w * 0.1, -h * 0.1], [w * 0.1, -h * 0.1]]); break;
    case 'moon': { const R = m / 2, d = R * 0.55, R2 = R * 0.82, xx = (d * d + R * R - R2 * R2) / (2 * d), yy = Math.sqrt(Math.max(0, R * R - xx * xx)); ctx.arc(0, 0, R, Math.atan2(-yy, xx), Math.atan2(yy, xx), true); ctx.arc(d, 0, R2, Math.atan2(yy, xx - d), Math.atan2(-yy, xx - d), false); ctx.closePath(); break; }
    case 'drop': ctx.moveTo(0, y); ctx.bezierCurveTo(w * 0.5, -h * 0.05, w * 0.5, h / 2, 0, h / 2); ctx.bezierCurveTo(-w * 0.5, h / 2, -w * 0.5, -h * 0.05, 0, y); ctx.closePath(); break;
    case 'cloud': { [[-0.26, 0.1, 0.22], [-0.05, -0.12, 0.28], [0.22, 0.0, 0.24], [0.3, 0.14, 0.18], [-0.38, 0.18, 0.15]].forEach(([cx, cy, r]) => { ctx.moveTo(cx * w + r * h, cy * h); ctx.arc(cx * w, cy * h, r * h, 0, TAU); }); ctx.rect(-w * 0.38, h * 0.1, w * 0.68, h * 0.24); break; }
    case 'sun': ctx.ellipse(0, 0, w * 0.26, h * 0.26, 0, 0, TAU); for (let i = 0; i < 12; i++) { const a = TAU * i / 12; ctx.moveTo(Math.cos(a - 0.12) * w * 0.34, Math.sin(a - 0.12) * h * 0.34); ctx.lineTo(Math.cos(a) * w / 2, Math.sin(a) * h / 2); ctx.lineTo(Math.cos(a + 0.12) * w * 0.34, Math.sin(a + 0.12) * h * 0.34); ctx.closePath(); } break;
    case 'leaf': ctx.moveTo(x, h / 2); ctx.bezierCurveTo(x, y + h * 0.1, w * 0.1, y - h * 0.02, w / 2, y); ctx.bezierCurveTo(w / 2, h * 0.1, w * 0.1, h / 2, x, h / 2); ctx.closePath(); break;
    case 'check': poly(ctx, [[x + w * 0.04, h * 0.06], [x + w * 0.2, -h * 0.1], [-w * 0.1, h * 0.22], [w * 0.28, -h * 0.34], [w / 2 - w * 0.04, -h * 0.18], [-w * 0.1, h * 0.46]]); break;
    case 'cross': { const t = w * 0.16; poly(ctx, [[x + t, y], [0, -t * 0.7], [w / 2 - t, y], [w / 2, y + t], [t * 0.7, 0], [w / 2, h / 2 - t], [w / 2 - t, h / 2], [0, t * 0.7], [x + t, h / 2], [x, h / 2 - t], [-t * 0.7, 0], [x, y + t]]); break; }
    case 'pin': ctx.moveTo(0, h / 2); ctx.bezierCurveTo(-w * 0.7, h * 0.05, -w * 0.5, y, 0, y); ctx.bezierCurveTo(w * 0.5, y, w * 0.7, h * 0.05, 0, h / 2); ctx.closePath(); ctx.moveTo(w * 0.16, y + h * 0.3); ctx.arc(0, y + h * 0.3, w * 0.16, 0, TAU, true); break;
    case 'bookmark': poly(ctx, [[x, y], [w / 2, y], [w / 2, h / 2], [0, h * 0.28], [x, h / 2]]); break;
    case 'speaker': poly(ctx, [[x, -h * 0.16], [x + w * 0.25, -h * 0.16], [x + w * 0.55, y + h * 0.1], [x + w * 0.55, h / 2 - h * 0.1], [x + w * 0.25, h * 0.16], [x, h * 0.16]]); break;
    case 'lock': rrect(ctx, x + w * 0.08, -h * 0.05, w * 0.84, h * 0.55, m * 0.08); ctx.moveTo(-w * 0.26, -h * 0.05); ctx.lineTo(-w * 0.26, -h * 0.22); ctx.arc(0, -h * 0.22, w * 0.26, PI, 0); ctx.lineTo(w * 0.26, -h * 0.05); ctx.lineTo(w * 0.16, -h * 0.05); ctx.lineTo(w * 0.16, -h * 0.22); ctx.arc(0, -h * 0.22, w * 0.16, 0, PI, true); ctx.lineTo(-w * 0.16, -h * 0.05); ctx.closePath(); break;
    case 'line': ctx.moveTo(x, 0); ctx.lineTo(w / 2, 0); break;
    case 'dashLine': case 'dotLine': ctx.moveTo(x, 0); ctx.lineTo(w / 2, 0); break;
    case 'wavy': for (let i = 0; i <= 60; i++) { const px = x + w * i / 60, py = Math.sin(i / 60 * TAU * 3) * h * 0.4; ctx[i ? 'lineTo' : 'moveTo'](px, py); } break;
    case 'zigzagLine': for (let i = 0; i <= 12; i++) ctx[i ? 'lineTo' : 'moveTo'](x + w * i / 12, (i % 2 ? -1 : 1) * h * 0.4); break;
    case 'arcLine': ctx.ellipse(0, h / 2, w / 2, h, 0, PI, TAU); break;
    case 'bracketL': ctx.moveTo(w / 2, y); ctx.lineTo(x, y); ctx.lineTo(x, h / 2); ctx.lineTo(w / 2, h / 2); break;
    case 'bracketR': ctx.moveTo(x, y); ctx.lineTo(w / 2, y); ctx.lineTo(w / 2, h / 2); ctx.lineTo(x, h / 2); break;
    case 'brace': ctx.moveTo(w / 2, y); ctx.quadraticCurveTo(0, y, 0, y + h * 0.14); ctx.lineTo(0, -h * 0.08); ctx.quadraticCurveTo(0, 0, x, 0); ctx.quadraticCurveTo(0, 0, 0, h * 0.08); ctx.lineTo(0, h / 2 - h * 0.14); ctx.quadraticCurveTo(0, h / 2, w / 2, h / 2); break;
    case 'underline': ctx.moveTo(x, h * 0.1); ctx.bezierCurveTo(x + w * 0.3, -h * 0.5, x + w * 0.6, h * 0.45, w / 2, -h * 0.2); ctx.lineTo(w / 2, h * 0.1); ctx.bezierCurveTo(x + w * 0.6, h * 0.5, x + w * 0.3, -h * 0.1, x, h * 0.45); ctx.closePath(); break;
    case 'scribble': for (let i = 0; i <= 90; i++) { const q = i / 90, px = x + w * q + Math.sin(q * TAU * 5) * w * 0.02, py = Math.sin(q * TAU * 6) * h * 0.4 * (0.5 + 0.5 * Math.sin(q * 9)); ctx[i ? 'lineTo' : 'moveTo'](px, py); } break;
    case 'spiral': for (let i = 0; i <= 160; i++) { const q = i / 160, a = q * TAU * 3.5, r = q; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * w / 2 * r, Math.sin(a) * h / 2 * r); } break;
    case 'doubleLine': ctx.rect(x, y, w, h * 0.3); ctx.rect(x, h * 0.2, w, h * 0.3); break;
    case 'frame': { const t = m * 0.04; ctx.rect(x, y, w, h); ctx.rect(x + t, y + t, w - t * 2, h - t * 2); break; }
    case 'frameRound': { const t = m * 0.04; rrect(ctx, x, y, w, h, m * 0.12); rrect(ctx, x + t, y + t, w - t * 2, h - t * 2, m * 0.09); break; }
    case 'frameDouble': { const t = m * 0.012, g = m * 0.03; ctx.rect(x, y, w, h); ctx.rect(x + t, y + t, w - t * 2, h - t * 2); ctx.rect(x + g, y + g, w - g * 2, h - g * 2); ctx.rect(x + g + t, y + g + t, w - (g + t) * 2, h - (g + t) * 2); break; }
    case 'corners': { const L = m * 0.14, t = m * 0.012; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => { const cx = sx * (w / 2 - m * 0.04), cy = sy * (h / 2 - m * 0.04); ctx.rect(Math.min(cx, cx - sx * L), Math.min(cy, cy - sy * t), L, t); ctx.rect(Math.min(cx, cx - sx * t), Math.min(cy, cy - sy * L), t, L); }); break; }
    case 'polaroid': { const t = m * 0.05; ctx.rect(x, y, w, h); ctx.rect(x + t, y + t, w - t * 2, h - t * 5); break; }
    case 'filmstrip': { const b = h * 0.1; ctx.rect(x, y, w, b); ctx.rect(x, h / 2 - b, w, b); const n = Math.max(6, Math.round(w / (b * 1.3))), cw = w / n; for (let i = 0; i < n; i++) { ctx.rect(x + i * cw + cw * 0.28, y + b * 0.25, cw * 0.44, b * 0.5); ctx.rect(x + i * cw + cw * 0.28, h / 2 - b * 0.75, cw * 0.44, b * 0.5); } break; }
    case 'vignetteFrame': ctx.rect(x, y, w, h); ctx.ellipse(0, 0, w * 0.42, h * 0.42, 0, 0, TAU, true); break;
    case 'progress': ctx.rect(x, y, w * clamp(lt / Math.max(0.01, dur), 0, 1), h); break;
    default: ctx.rect(x, y, w, h);
  }
}
