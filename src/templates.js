// 템플릿: 누르면 지금 재생 위치에 여러 요소를 한꺼번에 넣어 줌
import { S, makeClip, placeClip, commit, select, defText } from './store.js';
import { renderFrame } from './engine.js';
import { ensureFont } from './inspector.js';

const T = (content, o = {}) => ({ kind: 'text', text: { ...defText(), content, ...o.t }, ...o.c });
const BG = (c1, c2, type = 'linear', o = {}) => ({ kind: 'color', layer: 'bg', bg: { type, c1, c2: c2 || c1, angle: 35, animate: !!o.animate }, ...o.c });
const SH = (type, o = {}) => ({ kind: 'shape', shape: { type, fill: '#ffffff', fill2: '#ffffff', grad: false, stroke: '#ffffff', strokeW: 0, w: 400, h: 400, ...o.s }, ...o.c });
const IC = (id, o = {}) => ({ kind: 'icon', icon: { id, color: o.color || null, size: o.size || 300 }, ...o.c });

export const TEMPLATES = [
  { id: 'yt-intro', name: '유튜브 인트로', dur: 4, items: [
    BG('#14121f', '#2b2350', 'radial'),
    T('채널 이름', { t: { size: 150, font: 'Black Han Sans', bold: false }, c: { y: 0.45, animIn: 'pop', animOut: 'zoomIn' } }),
    T('오늘도 찾아와 주셔서 고마워요', { t: { size: 52, color: '#cfc8ff', bold: false }, c: { y: 0.6, start: 0.4, dur: 3.6, animIn: 'riseFade', animOut: 'fade' } }),
    SH('line', { s: { w: 520, h: 40, fill: '#ff7a59' }, c: { y: 0.53, start: 0.2, dur: 3.8, animIn: 'wipeL', animInDur: 0.6 } }),
  ] },
  { id: 'shorts-hook', name: '쇼츠 첫 자막', dur: 3, items: [
    T('끝까지 보세요!', { t: { size: 120, font: 'Black Han Sans', bold: false, color: '#ffe14d', stroke: 10, strokeColor: '#1b1200' }, c: { y: 0.2, animIn: 'pop', loop: 'shake' } }),
    T('3초 만에 알려 드림', { t: { size: 60, bg: true, bgColor: '#000000', bgAlpha: 0.7, bgPad: 20, bgRadius: 14, bold: true }, c: { y: 0.8, start: 0.3, dur: 2.7, animIn: 'slideD' } }),
  ] },
  { id: 'vlog', name: '브이로그 오프닝', dur: 4, items: [
    T('VLOG', { t: { size: 220, font: 'Bebas Neue', bold: false, spacing: 30 }, c: { y: 0.45, animIn: 'blur', animInDur: 1 } }),
    T(new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' }), { t: { size: 60, font: 'Nanum Pen Script', bold: false }, c: { y: 0.6, start: 0.6, dur: 3.4, animIn: 'fade' } }),
  ] },
  { id: 'sale', name: '세일 광고', dur: 5, items: [
    BG('#ff3d57', '#ff8a3d'),
    T('SALE', { t: { size: 260, font: 'Bebas Neue', bold: false, shadow: 30 }, c: { y: 0.38, animIn: 'zoomOut', loop: 'pulse' } }),
    T('최대 50% 할인', { t: { size: 90, font: 'Black Han Sans', bold: false, color: '#ffe14d' }, c: { y: 0.6, start: 0.4, dur: 4.6, animIn: 'riseFade' } }),
    T('이번 주 금요일까지', { t: { size: 46, bg: true, bgColor: '#ffffff', bgAlpha: 1, color: '#ff3d57', bgPad: 16, bgRadius: 40 }, c: { y: 0.75, start: 0.8, dur: 4.2, animIn: 'pop' } }),
    IC('fluent-emoji:sparkles', { size: 200, c: { x: 0.2, y: 0.25, animIn: 'pop', loop: 'swing' } }),
    IC('fluent-emoji:shopping-bags', { size: 220, c: { x: 0.82, y: 0.7, start: 0.5, dur: 4.5, animIn: 'pop', loop: 'float' } }),
  ] },
  { id: 'birthday', name: '생일 축하', dur: 5, items: [
    BG('#ffd6e7', '#c9e4ff'),
    T('Happy Birthday', { t: { size: 150, font: 'Pacifico', bold: false, color: '#ff4f8b', shadow: 10, shadowColor: '#ffffff' }, c: { y: 0.42, animIn: 'pop' } }),
    T('생일 축하해!', { t: { size: 70, font: 'Jua', bold: false, color: '#5b3fe4' }, c: { y: 0.6, start: 0.5, dur: 4.5, animIn: 'bounce', animInDur: 1 } }),
    IC('fluent-emoji:birthday-cake', { size: 260, c: { x: 0.5, y: 0.8, start: 0.3, dur: 4.7, animIn: 'pop' } }),
    IC('fluent-emoji:party-popper', { size: 220, c: { x: 0.15, y: 0.22, animIn: 'spin', loop: 'swing' } }),
    IC('fluent-emoji:balloon', { size: 240, c: { x: 0.86, y: 0.25, animIn: 'slideD', loop: 'float' } }),
  ] },
  { id: 'quote', name: '감성 인용구', dur: 6, items: [
    BG('#1c1b22'),
    T('하루하루가 모여\n인생이 된다', { t: { size: 90, font: 'Gowun Dodum', bold: false, lineH: 1.5, anim: 'typewriter' }, c: { y: 0.46 } }),
    T('— 오늘의 문장', { t: { size: 40, color: '#a7a3b7', bold: false }, c: { y: 0.66, start: 2.5, dur: 3.5, animIn: 'fade' } }),
  ] },
  { id: 'ending', name: '엔딩·구독', dur: 5, items: [
    T('시청해 주셔서 감사합니다', { t: { size: 80, font: 'Do Hyeon', bold: false }, c: { y: 0.35, animIn: 'riseFade' } }),
    SH('round', { s: { w: 460, h: 130, fill: '#ff0033' }, c: { y: 0.6, start: 0.6, dur: 4.4, animIn: 'pop', loop: 'pulse' } }),
    T('구독', { t: { size: 64, font: 'Do Hyeon', bold: false }, c: { y: 0.6, start: 0.6, dur: 4.4, animIn: 'pop', loop: 'pulse' } }),
    IC('fluent-emoji:bell', { size: 150, c: { x: 0.72, y: 0.6, start: 1, dur: 4, animIn: 'pop', loop: 'swing' } }),
    IC('fluent-emoji:thumbs-up', { size: 150, c: { x: 0.28, y: 0.6, start: 1.2, dur: 3.8, animIn: 'pop', loop: 'heart' } }),
  ] },
  { id: 'news', name: '뉴스 자막바', dur: 5, items: [
    SH('rect', { s: { w: 1400, h: 120, fill: '#1d3fbf' }, c: { x: 0.42, y: 0.84, animIn: 'wipeL', animInDur: 0.5, animOut: 'wipeR' } }),
    SH('rect', { s: { w: 220, h: 120, fill: '#ff3d3d' }, c: { x: 0.07, y: 0.84, animIn: 'slideL', animOut: 'slideL' } }),
    T('속보', { t: { size: 54, font: 'Black Han Sans', bold: false }, c: { x: 0.07, y: 0.84, animIn: 'slideL', animOut: 'slideL' } }),
    T('여기에 뉴스 제목을 입력하세요', { t: { size: 52, align: 'left' }, c: { x: 0.45, y: 0.84, start: 0.4, dur: 4.6, animIn: 'fade', animOut: 'fade' } }),
  ] },
  { id: 'countdown', name: '카운트다운', dur: 4, items: [
    BG('#111111'),
    SH('ring', { s: { w: 420, h: 420, fill: '#5b3fe4' }, c: { dur: 4, loop: 'pulse' } }),
    T('3', { t: { size: 260, font: 'Bebas Neue', bold: false }, c: { start: 0, dur: 1, animIn: 'zoomOut', animInDur: 0.3, animOut: 'fade', animOutDur: 0.2 } }),
    T('2', { t: { size: 260, font: 'Bebas Neue', bold: false }, c: { start: 1, dur: 1, animIn: 'zoomOut', animInDur: 0.3, animOut: 'fade', animOutDur: 0.2 } }),
    T('1', { t: { size: 260, font: 'Bebas Neue', bold: false }, c: { start: 2, dur: 1, animIn: 'zoomOut', animInDur: 0.3, animOut: 'fade', animOutDur: 0.2 } }),
    T('시작!', { t: { size: 180, font: 'Black Han Sans', bold: false, color: '#ffe14d' }, c: { start: 3, dur: 1, animIn: 'pop' } }),
  ] },
  { id: 'retro', name: '레트로 게임', dur: 4, items: [
    BG('#0b0b1a'),
    T('PLAYER 1', { t: { size: 70, font: 'Press Start 2P', bold: false, color: '#9dff6a' }, c: { y: 0.4, animIn: 'wipeL', animInDur: 0.8 } }),
    T('PRESS START', { t: { size: 40, font: 'Press Start 2P', bold: false, color: '#ffffff' }, c: { y: 0.6, start: 0.8, dur: 3.2, loop: 'blink' } }),
    IC('fluent-emoji:alien-monster', { size: 160, c: { x: 0.5, y: 0.22, start: 0.4, dur: 3.6, animIn: 'pop', loop: 'float' } }),
  ] },
  { id: 'travel', name: '여행 타이틀', dur: 5, items: [
    T('JEJU', { t: { size: 240, font: 'Bebas Neue', bold: false, spacing: 40, shadow: 20 }, c: { y: 0.45, animIn: 'blur', animInDur: 1.2, kb: 'zoomIn' } }),
    IC('mdi:map-marker', { size: 90, color: '#ff7a59', c: { x: 0.36, y: 0.63, start: 0.8, dur: 4.2, animIn: 'bounce' } }),
    T('제주도, 대한민국', { t: { size: 48, bold: false, align: 'left' }, c: { x: 0.52, y: 0.63, start: 0.9, dur: 4.1, animIn: 'riseFade' } }),
  ] },
  { id: 'recipe', name: '요리 단계', dur: 4, items: [
    SH('round', { s: { w: 300, h: 100, fill: '#ff7a59' }, c: { x: 0.15, y: 0.12, animIn: 'slideL' } }),
    T('STEP 1', { t: { size: 52, font: 'Montserrat' }, c: { x: 0.15, y: 0.12, animIn: 'slideL' } }),
    T('재료를 손질해요', { t: { size: 70, font: 'Jua', bold: false, stroke: 6, strokeColor: '#000000' }, c: { y: 0.85, start: 0.3, dur: 3.7, animIn: 'riseFade' } }),
  ] },
  { id: 'notice', name: '공지 카드', dur: 5, items: [
    BG('#f3f1ea'),
    SH('round', { s: { w: 1100, h: 620, fill: '#ffffff', stroke: '#e3dfd2', strokeW: 4 }, c: { shadow: 30, animIn: 'riseFade' } }),
    T('공지사항', { t: { size: 80, font: 'Black Han Sans', bold: false, color: '#1d1c24' }, c: { y: 0.32, start: 0.2, dur: 4.8, animIn: 'fade' } }),
    T('여기에 알릴 내용을 적어 주세요.\n두 줄까지 넣으면 보기 좋아요.', { t: { size: 46, color: '#55536a', bold: false, lineH: 1.5 }, c: { y: 0.55, start: 0.5, dur: 4.5, animIn: 'fade' } }),
  ] },
  { id: 'cinema', name: '시네마 레터박스', dur: 6, items: [
    SH('rect', { s: { w: 4000, h: 140, fill: '#000000' }, c: { y: 0.065, animIn: 'slideU', animInDur: 0.8 } }),
    SH('rect', { s: { w: 4000, h: 140, fill: '#000000' }, c: { y: 0.935, animIn: 'slideD', animInDur: 0.8 } }),
    T('A FILM BY YOU', { t: { size: 70, font: 'Playfair Display', spacing: 24, bold: false }, c: { y: 0.5, start: 1, dur: 4, animIn: 'fade', animInDur: 1.2, animOut: 'fade', animOutDur: 1 } }),
  ] },
  { id: 'social', name: 'SNS 아이디', dur: 4, items: [
    SH('round', { s: { w: 560, h: 110, fill: '#ffffff' }, c: { x: 0.25, y: 0.86, animIn: 'wipeL', animInDur: 0.5, animOut: 'wipeR' } }),
    IC('mdi:instagram', { size: 70, color: '#e1306c', c: { x: 0.1, y: 0.86, animIn: 'pop', animOut: 'fade' } }),
    T('@my_channel', { t: { size: 48, color: '#1d1c24', align: 'left', font: 'Montserrat' }, c: { x: 0.28, y: 0.86, start: 0.3, dur: 3.7, animIn: 'fade', animOut: 'fade' } }),
  ] },
  { id: 'quiz', name: '퀴즈', dur: 6, items: [
    BG('#2d5bff', '#6a3dff'),
    T('Q. 여기에 문제를 적어요', { t: { size: 80, font: 'Do Hyeon', bold: false }, c: { y: 0.3, animIn: 'pop' } }),
    SH('circle', { s: { w: 260, h: 260, fill: 'rgba(0,0,0,0)', stroke: '#ffffff', strokeW: 22 }, c: { x: 0.35, y: 0.65, start: 0.6, dur: 5.4, animIn: 'pop' } }),
    T('✕', { t: { size: 280, bold: true }, c: { x: 0.65, y: 0.65, start: 0.8, dur: 5.2, animIn: 'pop' } }),
    T('정답은?', { t: { size: 60, color: '#ffe14d', bold: true }, c: { y: 0.9, start: 1.5, dur: 4.5, animIn: 'riseFade', loop: 'pulse' } }),
  ] },
];

function build(tp, t0) {
  return tp.items.map(spec => {
    const { kind, layer, ...rest } = spec;
    const c = makeClip(kind, { ...JSON.parse(JSON.stringify(rest)), start: t0 + (rest.start || 0), dur: rest.dur ?? tp.dur });
    c._layer = layer;
    return c;
  });
}

export function applyTemplate(tp) {
  const clips = build(tp, S.time);
  clips.forEach(c => c.kind === 'text' && ensureFont(c.text.font));
  // 배경은 맨 아래, 나머지는 위쪽 트랙에 순서대로
  // 템플릿 요소는 순서대로 새 트랙을 위에 쌓아서 겹치는 순서가 항상 같게
  for (const c of clips) { delete c._layer; placeClip(c, { mode: 'newtop', time: c.start }); }
  select(clips[clips.length - 1]?.id || null);
  commit();
}

// 미리보기 그림 (가짜 프로젝트를 잠깐 그려서 만듦)
export function drawTemplate(cv, tp) {
  const real = S.project;
  const W = real?.w || 1920, H = real?.h || 1080;
  const clips = build(tp, 0);
  clips.forEach(c => c.kind === 'text' && ensureFont(c.text.font));
  const tracks = clips.map((c, i) => ({ id: 't' + i, kind: 'visual' })).reverse();
  clips.forEach((c, i) => (c.track = 't' + i));
  S.project = { w: W, h: H, bg: '#2a2833', tracks, clips };
  try { renderFrame(cv.getContext('2d'), cv.width, cv.height, Math.min(tp.dur - 0.3, 2.2)); } finally { S.project = real; }
}
