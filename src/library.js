// 왼쪽 자료실: 내 미디어, 녹화, 템플릿, 동영상, 사진, 음악·효과음, 텍스트, 스티커, 그래픽, 배경
import { S, on, emit, commit } from './store.js';
import { h, toast, fmtTime, confirmBox } from './ui.js';
import { importFiles, deleteMedia, addBlob, canRecord, startRecording } from './media.js';
import { addMediaClip, addElement } from './actions.js';
import { SFX, BGM, makeSfx, makeBgm } from './sounds.js';
import { FONT_STACK, shapePath } from './engine.js';
import { icon } from './icons.js';
import { renderStock } from './stock.js';
import { renderCaptionTab } from './captions.js';
import { renderOverlayTab, renderBgTab, renderTransitionTab, addOverlay, applyTransitionToClip } from './lib_fx.js';
import { OVERLAYS } from './procedural.js';
import { TEMPLATES, applyTemplate, drawTemplate } from './templates.js';
import { ensureFont } from './inspector.js';

export const FONTS = [
  ['Noto Sans KR', '본고딕'], ['Nanum Gothic', '나눔고딕'], ['Gothic A1', '고딕 A1'], ['IBM Plex Sans KR', 'IBM 플렉스'], ['Black Han Sans', '검은고딕'],
  ['Do Hyeon', '도현'], ['Jua', '주아'], ['Gowun Dodum', '고운돋움'], ['Gowun Batang', '고운바탕'], ['Nanum Myeongjo', '나눔명조'], ['Hahmlet', '함렛'],
  ['Song Myung', '송명'], ['Nanum Pen Script', '나눔손글씨 펜'], ['Nanum Brush Script', '나눔손글씨 붓'], ['Gaegu', '개구'], ['Sunflower', '해바라기'],
  ['Yeon Sung', '연성'], ['Gamja Flower', '감자꽃'], ['Hi Melody', '하이멜로디'], ['Dongle', '동글'], ['Gugi', '구기'], ['East Sea Dokdo', '동해 독도'],
  ['Dokdo', '독도'], ['Stylish', '스타일리시'], ['Poor Story', '푸어스토리'], ['Cute Font', '귀여운 글꼴'], ['Kirang Haerang', '기랑해랑'], ['Single Day', '싱글데이'],
  ['Black And White Picture', '흑백사진'], ['Bagel Fat One', '베이글'], ['Orbit', '오르빗'], ['Diphylleia', '디필레이아'], ['Gasoek One', '가석'], ['Moirai One', '모이라이'],
  ['Nanum Gothic Coding', '나눔고딕 코딩'],
  ['Montserrat', 'Montserrat'], ['Poppins', 'Poppins'], ['Inter', 'Inter'], ['Raleway', 'Raleway'], ['Oswald', 'Oswald'], ['Bebas Neue', 'Bebas Neue'],
  ['Anton', 'Anton'], ['Archivo Black', 'Archivo Black'], ['Playfair Display', 'Playfair'], ['Abril Fatface', 'Abril Fatface'], ['Roboto Slab', 'Roboto Slab'],
  ['Pacifico', 'Pacifico'], ['Lobster', 'Lobster'], ['Dancing Script', 'Dancing Script'], ['Caveat', 'Caveat'], ['Satisfy', 'Satisfy'], ['Permanent Marker', 'Permanent Marker'],
  ['Righteous', 'Righteous'], ['Bungee', 'Bungee'], ['Bangers', 'Bangers'], ['Luckiest Guy', 'Luckiest Guy'], ['Shrikhand', 'Shrikhand'], ['Monoton', 'Monoton'],
  ['Press Start 2P', 'Press Start 2P'], ['Rubik Mono One', 'Rubik Mono One'], ['Comfortaa', 'Comfortaa'],
];
export const FONT_WEIGHTS = ['Noto Sans KR', 'IBM Plex Sans KR', 'Montserrat', 'Playfair Display', 'Oswald', 'Gowun Dodum', 'Nanum Myeongjo', 'Orbit', 'Poppins', 'Inter', 'Raleway', 'Nanum Gothic', 'Gothic A1', 'Hahmlet'];

export const TEXT_PRESETS = [
  { name: '큰 제목', t: { content: '큰 제목', size: 150, font: 'Black Han Sans', bold: false }, animIn: 'pop' },
  { name: '부제목', t: { content: '부제목을 입력하세요', size: 70, font: 'Noto Sans KR', bold: false } , animIn: 'riseFade' },
  { name: '하단 자막', t: { content: '여기에 자막을 넣으세요', size: 54, bg: true, bgAlpha: 0.6, bgPad: 18, bgRadius: 10 }, y: 0.86, dur: 3 },
  { name: '유튜브 자막', t: { content: '자막 스타일', size: 64, stroke: 6, strokeColor: '#000000', font: 'Jua', bold: false }, y: 0.85, dur: 3 },
  { name: '노란 예능', t: { content: '대박!!', size: 140, color: '#ffe14d', stroke: 10, strokeColor: '#3b1d00', font: 'Black Han Sans', bold: false, shadow: 12 }, animIn: 'pop', loop: 'shake' },
  { name: '네온', t: { content: 'NEON', size: 140, color: '#ff4fd8', font: 'Bebas Neue', bold: false, shadow: 40, shadowColor: '#ff4fd8', anim: 'glow' }, animIn: 'fade' },
  { name: '타자기', t: { content: '한 글자씩 나타나요...', size: 72, font: 'Nanum Myeongjo', anim: 'typewriter' } },
  { name: '단어 등장', t: { content: '단어가 하나씩 등장합니다', size: 76, anim: 'words' } },
  { name: '물결', t: { content: '물결치는 글자', size: 90, font: 'Jua', bold: false, anim: 'wave', color: '#7cf3ff', stroke: 4, strokeColor: '#00334d' } },
  { name: '무지개', t: { content: '무지개 글자', size: 100, font: 'Do Hyeon', bold: false, anim: 'rainbow', stroke: 4 } },
  { name: '말랑 젤리', t: { content: '말랑말랑', size: 110, font: 'Dongle', bold: false, color: '#ffb3d9', anim: 'jelly', stroke: 6, strokeColor: '#7a1f4b' } },
  { name: '손글씨', t: { content: '오늘의 기록', size: 120, font: 'Nanum Pen Script', bold: false }, animIn: 'wipeL', animInDur: 1 },
  { name: '붓글씨', t: { content: '열정', size: 200, font: 'East Sea Dokdo', bold: false, color: '#ff3b3b' }, animIn: 'zoomOut' },
  { name: '라벨 박스', t: { content: 'NEW', size: 70, bg: true, bgColor: '#ff3d71', bgAlpha: 1, bgPad: 22, bgRadius: 40, font: 'Montserrat' }, loop: 'pulse' },
  { name: '인용구', t: { content: '“좋은 영상은\n좋은 이야기에서”', size: 74, font: 'Gowun Dodum', bold: false, italic: true, lineH: 1.4 }, animIn: 'fade', animInDur: 1 },
  { name: '레트로 게임', t: { content: 'GAME START', size: 64, font: 'Press Start 2P', bold: false, color: '#9dff6a', stroke: 6, strokeColor: '#14300a' }, loop: 'blink' },
  { name: '시네마 타이틀', t: { content: 'THE STORY', size: 130, font: 'Playfair Display', spacing: 20, upper: true }, animIn: 'blur', animInDur: 1.2, animOut: 'fade' },
  { name: '구독·좋아요', t: { content: '👍 구독 · 좋아요 · 알림 설정 🔔', size: 58, bg: true, bgColor: '#ff0033', bgAlpha: 1, bgPad: 22, bgRadius: 50, font: 'Do Hyeon', bold: false }, y: 0.82, animIn: 'slideD', animOut: 'slideD', loop: 'pulse' },
  { name: '말풍선', t: { content: '안녕하세요!', size: 64, color: '#222222', bg: true, bgColor: '#ffffff', bgAlpha: 1, bgPad: 28, bgRadius: 40, font: 'Jua', bold: false }, animIn: 'pop', loop: 'float' },
  { name: '그림자 굵게', t: { content: 'BOLD', size: 170, font: 'Oswald', shadow: 30, shadowColor: '#000000' }, animIn: 'slideL' },
  { name: '엔딩 크레딧', t: { content: '감독 홍길동\n촬영 김철수\n편집 컷플로우\n\n시청해 주셔서 감사합니다', size: 56, lineH: 1.6, bold: false }, y: 0.5, animIn: 'slideD', animInDur: 2, dur: 6 },
  { name: '깔끔 영문', t: { content: 'Hello World', size: 110, font: 'Montserrat' }, animIn: 'riseFade' },
  { name: '귀여운 글씨', t: { content: '꺄아~ 귀여워', size: 100, font: 'Gamja Flower', bold: false, color: '#ffd1e8', stroke: 5, strokeColor: '#c2185b' }, loop: 'swing' },
  { name: '외곽선만', t: { content: 'OUTLINE', size: 150, font: 'Bebas Neue', bold: false, color: 'rgba(0,0,0,0)', stroke: 3, strokeColor: '#ffffff' }, animIn: 'fade' },
  { name: '포스터 제목', t: { content: 'SUMMER', size: 220, font: 'Anton', spacing: 10 }, animIn: 'zoomOut' },
  { name: '만화 효과', t: { content: 'POW!', size: 200, font: 'Bangers', bold: false, color: '#ffde00', stroke: 12, strokeColor: '#c40000' }, animIn: 'pop', loop: 'shake' },
  { name: '우아한 필기', t: { content: 'Thank you', size: 150, font: 'Dancing Script', bold: false }, animIn: 'wipeL', animInDur: 1.2 },
  { name: '메모 손글씨', t: { content: '잊지 말기!', size: 110, font: 'Caveat', bold: false, color: '#1d1c24', bg: true, bgColor: '#fff27a', bgAlpha: 1, bgPad: 30, bgRadius: 6 }, rot: -4, animIn: 'pop' },
  { name: '레트로 네온', t: { content: 'OPEN', size: 180, font: 'Monoton', bold: false, color: '#5cf2ff', shadow: 40, shadowColor: '#00b3ff' }, loop: 'blink' },
  { name: '굵은 블록', t: { content: 'BIG NEWS', size: 140, font: 'Archivo Black', bold: false, bg: true, bgColor: '#5b3fe4', bgAlpha: 1, bgPad: 30, bgRadius: 0 }, animIn: 'wipeL' },
  { name: '고딕 자막', t: { content: '깔끔한 자막입니다', size: 56, font: 'Gothic A1', stroke: 5, strokeColor: '#000000' }, y: 0.88, dur: 3 },
  { name: '명조 타이틀', t: { content: '그해 여름', size: 140, font: 'Hahmlet', bold: false, spacing: 12 }, animIn: 'blur', animInDur: 1.5 },
  { name: '귀여운 동글', t: { content: '오늘도 화이팅', size: 120, font: 'Cute Font', bold: false, color: '#ff7aa8', stroke: 6, strokeColor: '#ffffff' }, loop: 'float' },
  { name: '라운드 버튼', t: { content: '자세히 보기 >', size: 54, font: 'Poppins', bg: true, bgColor: '#ffffff', bgAlpha: 1, color: '#1d1c24', bgPad: 26, bgRadius: 60 }, animIn: 'riseFade', loop: 'pulse' },
  { name: '아케이드', t: { content: 'HIGH SCORE', size: 90, font: 'Bungee', bold: false, color: '#ffcc00', stroke: 6, strokeColor: '#5a1fff' }, animIn: 'bounce', animInDur: 1 },
  { name: '빈티지 필기', t: { content: 'Since 2026', size: 120, font: 'Satisfy', bold: false, color: '#f5e6c8', shadow: 10 }, animIn: 'fade', animInDur: 1.2 },
  { name: '세로 강조', t: { content: '진짜\n중요한\n이야기', size: 120, font: 'Gasoek One', bold: false, lineH: 1.1, color: '#ffffff', stroke: 4 }, animIn: 'slideU' },
  { name: '코드 글씨', t: { content: 'console.log("hi")', size: 64, font: 'Nanum Gothic Coding', color: '#7CFC9A', bg: true, bgColor: '#0d1117', bgAlpha: 1, bgPad: 24, bgRadius: 12, anim: 'typewriter' } },
  { name: '팝 아트', t: { content: 'WOW', size: 240, font: 'Luckiest Guy', bold: false, color: '#ff4fa3', stroke: 14, strokeColor: '#1d1c24', anim: 'jelly' }, animIn: 'pop' },
  { name: '미니멀 영문', t: { content: 'minimal', size: 120, font: 'Comfortaa', bold: false, spacing: 16 }, animIn: 'riseFade' },
];

const EMOJI = {
  '표정': '😀😃😄😁😆😅🤣😂🙂😉😊😇🥰😍🤩😘😋😛😜🤪😎🤓🧐🥳😏😒😞😔😟😕🙁😣😖😫😩🥺😢😭😤😠😡🤬🤯😳🥵🥶😱😨😰😓🤗🤔🤭🤫😶😐😑😬🙄😯😦😧😮😲🥱😴🤤😪😵🤐🥴🤢🤮🤧😷🤒🤕🤑🤠😈👿👻💀☠️👽🤖💩😺😸😹😻😼😽🙀😿😾',
  '손·사람': '👍👎👌✌️🤞🤟🤘🤙👈👉👆👇☝️✋🤚🖐️🖖👋🤏✍️👏🙌👐🤲🙏💪🦾🧠👀👁️👄💋🙋🙆🙅🤷🤦💃🕺🏃🚶🧘',
  '하트·기호': '❤️🧡💛💚💙💜🖤🤍🤎💔❣️💕💞💓💗💖💘💝💯💢💥💫💦💨🕳️💬💭🗯️💤✅❌⭕❗❓‼️⁉️⚠️🚫🔞🆕🆗🆒🆙🔥✨⭐🌟⚡',
  '동물·자연': '🐶🐱🐭🐹🐰🦊🐻🐼🐨🐯🦁🐮🐷🐸🐵🐔🐧🐦🐤🦆🦅🦉🦄🐝🦋🐌🐞🐢🐍🐙🦑🦀🐠🐬🐳🦈🐊🦒🐘🌸🌹🌻🌼🌷🌱🌲🌴🍀🍁🍂🌈☀️🌤️⛅🌧️⛈️❄️☃️🌊🌙🌍',
  '음식': '🍎🍊🍋🍌🍉🍇🍓🍒🍑🥭🍍🥥🥝🍅🥑🍆🥕🌽🌶️🥔🍞🧀🍳🥓🍔🍟🍕🌭🌮🍜🍣🍱🍙🍚🍦🍩🍪🎂🍰🧁🍫🍬🍭☕🍵🧋🍺🥂🍷🥤',
  '활동·물건': '⚽🏀🏈⚾🎾🏐🎱🏓🏸🥊🎯🎮🕹️🎲🧩🎨🎬🎤🎧🎼🎹🥁🎷🎸🎻🎁🎈🎉🎊🏆🥇🥈🥉🏅📷📸📹🎥📱💻⌨️🖥️💡🔦📚📖✏️📌📎✂️🔑🔒💰💎⏰⌛🚀✈️🚗🚲🏠🏫⛺',
  '국기·표시': '🇰🇷🇺🇸🇯🇵🇨🇳🇬🇧🇫🇷🇩🇪🇮🇹🇪🇸🇨🇦🇧🇷🇻🇳🇹🇭🏁🚩🏳️‍🌈➡️⬅️⬆️⬇️↗️↘️↙️↖️🔄🔁▶️⏸️⏹️⏺️⏭️⏮️🔊🔇📢📣🔔🔕',
};

const SOLIDS = ['#000000', '#ffffff', '#1f2937', '#ef4444', '#f97316', '#facc15', '#22c55e', '#14b8a6', '#3b82f6', '#6366f1', '#a855f7', '#ec4899', '#fde2e4', '#e2f0cb', '#cde7f0', '#fff1c1'];
const GRADS = [
  ['#7c5cff', '#22d3ee'], ['#ff6a88', '#ff99ac'], ['#f6d365', '#fda085'], ['#43e97b', '#38f9d7'], ['#4facfe', '#00f2fe'], ['#fa709a', '#fee140'],
  ['#30cfd0', '#330867'], ['#a18cd1', '#fbc2eb'], ['#ff0844', '#ffb199'], ['#0f2027', '#2c5364'], ['#232526', '#414345'], ['#ee9ca7', '#ffdde1'],
  ['#ff512f', '#dd2476'], ['#1d976c', '#93f9b9'], ['#141e30', '#243b55'], ['#f7971e', '#ffd200'],
];

export const SHAPES = [
  ['rect', '사각형'], ['round', '둥근 사각'], ['circle', '원'], ['ring', '고리'], ['triangle', '삼각형'], ['diamond', '마름모'],
  ['hexagon', '육각형'], ['star', '별'], ['heart', '하트'], ['arrow', '화살표'], ['line', '선'], ['bubble', '말풍선'],
  ['plus', '더하기'], ['frame', '테두리'], ['progress', '진행 막대'],
];

let panel, activeTab = 'media', collapsed = false;
const sub = { audio: 'basic', sticker: 'online', graphic: 'icon' };
const TABS = [
  ['media', 'media', '내 미디어'], ['record', 'record', '녹화'], ['template', 'sidebar', '템플릿'], ['video', 'video', '동영상'],
  ['photo', 'image', '사진'], ['audio', 'audio', '음악·효과음'], ['caption', 'caption', '자막'], ['text', 'text', '텍스트'], ['sticker', 'sticker', '스티커'],
  ['graphic', 'shape', '그래픽'], ['overlay', 'overlay', '오버레이'], ['bg', 'bg', '배경'], ['transition', 'transition', '전환'],
];
export const LIB_TABS = TABS;

export function initLibrary(rail, body) {
  panel = body;
  rail.innerHTML = '';
  for (const [id, ic, label] of TABS) {
    rail.append(h('button', { class: 'rail-btn' + (id === activeTab ? ' on' : ''), 'data-tab': id, title: label, onclick: () => {
      if (id === activeTab && !document.body.classList.contains('lib-closed') && innerWidth > 600) { setCollapsed(true); return; }
      setCollapsed(false); showTab(id);
    } }, icon(ic, 22), h('span', {}, label)));
  }
  on('media', () => activeTab === 'media' && renderTab());
  renderTab();
}
export function setCollapsed(v) { collapsed = v; document.body.classList.toggle('lib-closed', v); emit('layout'); }
export function showTab(id) {
  activeTab = id;
  document.querySelectorAll('.rail-btn').forEach(b => b.classList.toggle('on', b.dataset.tab === id));
  renderTab();
  emit('libtab', id);
}

function drag(el, data) {
  el.draggable = true;
  el.addEventListener('dragstart', e => { e.dataTransfer.setData('text/cutflow', JSON.stringify(data)); e.dataTransfer.effectAllowed = 'copy'; });
  return el;
}

export function dropPreset(d, opt) {
  if (d.type === 'text') addText(TEXT_PRESETS[d.i], opt);
  else if (d.type === 'sticker') addElement('sticker', { sticker: { emoji: d.emoji }, dur: 3, animIn: 'pop' }, opt);
  else if (d.type === 'shape') addShape(d.shape, opt);
  else if (d.type === 'bg') addElement('color', { bg: d.bg }, opt);
  else if (d.type === 'overlay') { const def = OVERLAYS.find(o => o.id === d.id); if (def) addOverlay(def, { ...opt, mode: 'free' }); }
  else if (d.type === 'trans') {
    const P = S.project, t = opt.time ?? S.time;
    const c = P.clips.filter(x => x.track === opt.track && x.kind !== 'audio').sort((a, b) => Math.abs(a.start - t) - Math.abs(b.start - t)).find(x => t >= x.start - 0.3 && t <= x.start + x.dur) || P.clips.filter(x => x.track === opt.track).sort((a, b) => Math.abs(a.start - t) - Math.abs(b.start - t))[0];
    if (c) { applyTransitionToClip(c, d.id); commit(); toast('전환을 넣었어요'); }
  }
}

function addText(p, opt) {
  const { t, name, ...rest } = p;
  ensureFont(t.font || 'Noto Sans KR');
  return addElement('text', { text: t, dur: 4, ...rest }, opt);
}
function addShape(type, opt) {
  const ex = { shape: { type } };
  if (type === 'line') ex.shape.h = 60, ex.shape.w = 600;
  if (type === 'arrow') ex.shape.w = 500, ex.shape.h = 260;
  const P = S.project, u = Math.min(P.w, P.h) / 1080;
  if (type === 'progress') Object.assign(ex, { shape: { type, w: P.w / u, h: 20, fill: '#ff3d71' }, y: 1 - 10 / P.h });
  if (type === 'frame') Object.assign(ex, { shape: { type, w: P.w / u, h: P.h / u, fill: '#ffffff' } });
  if (type === 'bubble') ex.shape.fill = '#ffffff', ex.shape.w = 600, ex.shape.h = 380;
  return addElement('shape', ex, opt);
}

function section(title, ...kids) { return h('div', { class: 'lib-sec' }, title ? h('h4', {}, title) : null, ...kids); }
function seg(key, opts) {
  return h('div', { class: 'seg' }, opts.map(([v, t]) => h('button', { class: sub[key] === v ? 'on' : '', onclick: () => { sub[key] = v; renderTab(); } }, t)));
}

function renderTab() {
  if (!panel) return;
  panel.innerHTML = '';
  panel.append(h('div', { class: 'lib-title' }, h('span', {}, TABS.find(t => t[0] === activeTab)[2]),
    h('button', { class: 'icon-btn sm lib-hide', title: '패널 접기', onclick: () => setCollapsed(true) }, icon('close', 18))));
  ({
    media: tabMedia, record: tabRecord, template: tabTemplate, video: () => renderStock(panel, 'video'), photo: () => renderStock(panel, 'photo'),
    audio: tabAudio, caption: () => renderCaptionTab(panel, renderTab), text: tabText, sticker: tabSticker, graphic: tabGraphic, overlay: () => renderOverlayTab(panel, renderTab), bg: () => renderBgTab(panel, renderTab, drag), transition: () => renderTransitionTab(panel, renderTab),
  })[activeTab]();
}

function tabMedia() {
  const inp = h('input', { type: 'file', multiple: true, accept: 'video/*,image/*,audio/*', style: { display: 'none' }, onchange: async e => { const ms = await importFiles(e.target.files); e.target.value = ''; if (ms.length === 1) addMediaClip(ms[0]); } });
  panel.append(inp, h('button', { class: 'btn primary big', onclick: () => inp.click() }, icon('upload', 18), '미디어 가져오기'),
    h('p', { class: 'muted small' }, '내 영상·사진·음악을 고르거나 화면으로 끌어다 놓으세요.'));
  const missing = missingMedia().filter(([, i]) => i.kind !== 'sfx' && i.kind !== 'bgm');
  if (missing.length) {
    const box = h('div', { class: 'missing-box' }, h('b', {}, icon('warn', 16), ` 원본 파일 ${missing.length}개가 이 기기에 없어요`),
      h('p', { class: 'muted small' }, '다른 기기에서 만든 프로젝트예요. 같은 파일을 골라 주면 다시 연결돼요.'));
    for (const [id, info] of missing) {
      const pick = h('input', { type: 'file', accept: info.type + '/*', style: { display: 'none' }, onchange: async e => {
        const f = e.target.files[0]; if (!f) return;
        const m = await addBlob(f, info.name, info.type, { id });
        if (m) { toast(`"${info.name}" 다시 연결했어요`); commit(); }
      } });
      box.append(h('div', { class: 'missing-row' }, pick, h('span', {}, icon(info.type === 'audio' ? 'audio' : info.type === 'image' ? 'image' : 'video', 15), ' ', info.name),
        h('button', { class: 'btn sm', onclick: () => pick.click() }, '파일 연결')));
    }
    panel.append(box);
  }
  const items = [...S.media.values()].filter(m => m.kind !== 'sfx' && m.kind !== 'bgm').sort((a, b) => b.added - a.added);
  if (!items.length) { panel.append(h('div', { class: 'empty-box' }, icon('media', 30), h('p', {}, '아직 추가한 미디어가 없어요'))); return; }
  const grid = h('div', { class: 'media-grid' });
  for (const m of items) {
    const card = drag(h('div', { class: 'media-card', title: m.name + (m.credit ? `\n${m.credit.author} · ${m.credit.license}` : '') },
      h('div', { class: 'mthumb', style: m.poster ? { backgroundImage: `url("${m.poster}")` } : {} }, m.type === 'audio' ? icon('audio', 26) : null,
        h('span', { class: 'mdur' }, m.type === 'image' ? '사진' : fmtTime(m.duration, false)), m.remote ? h('span', { class: 'mweb', title: '인터넷 자료 (기기에 저장 안 함)' }, icon('cloud', 13)) : null),
      h('div', { class: 'mname' }, m.name),
      h('div', { class: 'mact' },
        h('button', { class: 'mini add', title: '타임라인에 추가', onclick: e => { e.stopPropagation(); addMediaClip(m); } }, icon('plus', 15)),
        h('button', { class: 'mini', title: '삭제', onclick: async e => {
          e.stopPropagation();
          const used = S.project.clips.some(c => c.mediaId === m.id);
          if (used && !(await confirmBox('미디어 삭제', '타임라인에서 쓰는 클립도 함께 지워져요.', '삭제'))) return;
          if (used) S.project.clips = S.project.clips.filter(c => c.mediaId !== m.id);
          await deleteMedia(m.id); commit();
        } }, icon('trash', 15))),
    ), { type: 'media', id: m.id });
    card.addEventListener('dblclick', () => addMediaClip(m));
    grid.append(card);
  }
  panel.append(grid);
}

let recState = null;
function tabRecord() {
  const opts = [['camera', 'camera', '카메라 녹화', '웹캠이나 휴대폰 카메라로 찍어요'], ['screen', 'screen', '화면 녹화', '컴퓨터 화면을 녹화해요'], ['mic', 'mic', '목소리 녹음', '내레이션을 녹음해요']];
  if (recState) {
    const sec = h('b', { class: 'rec-time' }, '0:00');
    const tick = setInterval(() => { if (!document.body.contains(sec)) return clearInterval(tick); sec.textContent = fmtTime((performance.now() - recState.started) / 1000, false); }, 250);
    const vid = recState.kind !== 'mic' ? h('video', { class: 'rec-preview', autoplay: true, muted: true, playsinline: true }) : h('div', { class: 'rec-mic' }, icon('mic', 48));
    if (vid.tagName === 'VIDEO') { vid.muted = true; vid.srcObject = recState.stream; }
    panel.append(section('', vid, h('div', { class: 'rec-row' }, h('span', { class: 'rec-dot' }), '녹화 중 ', sec),
      h('button', { class: 'btn danger big', onclick: stopRec }, '녹화 끝내기')));
    return;
  }
  for (const [k, ic, t, d] of opts) {
    panel.append(h('button', { class: 'rec-card', disabled: !canRecord[k], onclick: () => beginRec(k) },
      h('span', { class: 'rec-ic' }, icon(ic, 24)), h('div', {}, h('b', {}, t), h('small', {}, canRecord[k] ? d : '이 기기에서는 쓸 수 없어요'))));
  }
  panel.append(h('p', { class: 'muted small' }, '녹화가 끝나면 내 미디어에 들어가고 타임라인에 바로 추가돼요.'));
}
async function beginRec(kind) {
  try { const r = await startRecording(kind); recState = { ...r, kind }; r.onEnded(stopRec); renderTab(); }
  catch (e) { toast('녹화를 시작할 수 없어요. 권한을 허용했는지 확인해 주세요.'); console.warn(e); }
}
async function stopRec() {
  if (!recState) return;
  const st = recState; recState = null;
  const { blob, duration } = await st.stop();
  renderTab();
  const name = { camera: '카메라', screen: '화면 녹화', mic: '녹음' }[st.kind] + ' ' + new Date().toLocaleTimeString('ko-KR');
  const m = await addBlob(blob, name, st.kind === 'mic' ? 'audio' : 'video', { duration });
  if (m) { addMediaClip(m); toast('녹화본을 추가했어요'); }
}

function tabTemplate() {
  panel.append(h('p', { class: 'muted small' }, '누르면 지금 재생 위치에 들어가요. 글자와 색은 마음대로 바꾸세요.'));
  const g = h('div', { class: 'tpl-grid' });
  const P = S.project;
  for (const tp of TEMPLATES) {
    const cv = h('canvas', { width: 240, height: Math.round(240 * P.h / P.w) });
    g.append(h('button', { class: 'tpl-card', onclick: () => applyTemplate(tp) }, h('div', { class: 'tpl-thumb' }, cv), h('small', {}, tp.name)));
    drawTemplate(cv, tp);
    setTimeout(() => drawTemplate(cv, tp), 900);
    setTimeout(() => drawTemplate(cv, tp), 2500);
  }
  panel.append(g);
}

function tabText() {
  const grid = h('div', { class: 'preset-grid' });
  TEXT_PRESETS.forEach((p, i) => {
    const t = p.t;
    const st = {
      fontFamily: FONT_STACK(t.font || 'Noto Sans KR'), fontWeight: t.bold === false ? 400 : 800,
      color: t.color && !t.color.includes('rgba(0,0,0,0)') ? t.color : '#ffffff', fontStyle: t.italic ? 'italic' : 'normal',
      background: t.bg ? t.bgColor || '#000' : 'transparent', borderRadius: t.bg ? '10px' : 0, padding: t.bg ? '2px 8px' : 0,
      WebkitTextStroke: t.stroke ? `1px ${t.strokeColor || '#000'}` : '', textShadow: t.shadow ? `0 0 6px ${t.shadowColor || '#000'}` : '',
    };
    grid.append(drag(h('button', { class: 'preset-card', onclick: () => addText(p) },
      h('div', { class: 'pv' }, h('span', { style: st }, t.content.split('\n')[0].slice(0, 12))), h('small', {}, p.name)), { type: 'text', i }));
  });
  panel.append(h('button', { class: 'btn primary big', onclick: () => addText({ t: {} }) }, icon('plus', 18), '텍스트 추가'), section('텍스트 스타일', grid));
}

function tabSticker() {
  panel.append(seg('sticker', [['online', '스티커 1만여 개'], ['emoji', '기본 이모지']]));
  if (sub.sticker === 'online') return renderStock(panel, 'sticker');
  const search = h('input', { class: 'inp', placeholder: '이모지를 붙여넣고 Enter (예: 🐣)', onkeydown: e => {
    if (e.key === 'Enter' && e.target.value.trim()) { addElement('sticker', { sticker: { emoji: e.target.value.trim() }, dur: 3, animIn: 'pop' }); e.target.value = ''; }
  } });
  panel.append(search);
  for (const [cat, str] of Object.entries(EMOJI)) {
    const g = h('div', { class: 'emoji-grid' });
    const segs = typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(str)].map(s => s.segment) : [...str];
    for (const e of segs) {
      if (!e.trim() || e === '️') continue;
      g.append(drag(h('button', { class: 'emoji', onclick: () => addElement('sticker', { sticker: { emoji: e }, dur: 3, animIn: 'pop' }) }, e), { type: 'sticker', emoji: e }));
    }
    panel.append(section(cat, g));
  }
}

function tabGraphic() {
  panel.append(seg('graphic', [['icon', '아이콘 4만여 개'], ['shape', '도형']]));
  if (sub.graphic === 'icon') return renderStock(panel, 'icon');
  const g = h('div', { class: 'shape-grid' });
  for (const [type, name] of SHAPES) {
    const cv = h('canvas', { width: 80, height: 60 });
    const x = cv.getContext('2d');
    x.translate(40, 30);
    shapePath(x, type, type === 'line' || type === 'progress' ? 64 : 48, type === 'line' ? 20 : type === 'progress' ? 12 : 44, 0.6, 1);
    x.fillStyle = '#5b3fe4'; x.fill('evenodd');
    g.append(drag(h('button', { class: 'shape-card', onclick: () => addShape(type) }, cv, h('small', {}, name)), { type: 'shape', shape: type }));
  }
  panel.append(g, h('p', { class: 'muted small' }, '진행 막대는 클립 길이에 맞춰 차오르는 애니메이션이 들어가요.'));
}

function tabBg() {
  const g1 = h('div', { class: 'swatch-grid' });
  for (const c of SOLIDS) {
    const bg = { type: 'solid', c1: c, c2: c, angle: 0, animate: false };
    g1.append(drag(h('button', { class: 'swatch', style: { background: c }, title: c, onclick: () => addElement('color', { bg }) }), { type: 'bg', bg }));
  }
  const g2 = h('div', { class: 'swatch-grid' });
  GRADS.forEach(([a, b], i) => {
    const bg = { type: i % 4 === 3 ? 'radial' : 'linear', c1: a, c2: b, angle: 45, animate: false };
    g2.append(drag(h('button', { class: 'swatch', style: { background: bg.type === 'radial' ? `radial-gradient(${a},${b})` : `linear-gradient(135deg,${a},${b})` }, onclick: () => addElement('color', { bg }) }), { type: 'bg', bg }));
  });
  const g3 = h('div', { class: 'swatch-grid' });
  GRADS.slice(0, 8).forEach(([a, b]) => {
    const bg = { type: 'linear', c1: a, c2: b, angle: 0, animate: true };
    g3.append(drag(h('button', { class: 'swatch anim', style: { background: `linear-gradient(90deg,${a},${b},${a})` }, onclick: () => addElement('color', { bg }) }), { type: 'bg', bg }));
  });
  panel.append(section('단색', g1), section('그라데이션', g2), section('움직이는 배경', g3),
    h('p', { class: 'muted small' }, '사진 배경은 "사진" 탭에서 찾아 넣고 맨 아래 트랙으로 옮기면 돼요.'));
}

const audioCache = new Map();
function tabAudio() {
  panel.append(seg('audio', [['basic', '기본 제공'], ['music', '음악 검색'], ['sfx', '효과음 검색']]));
  if (sub.audio === 'music') return renderStock(panel, 'music');
  if (sub.audio === 'sfx') return renderStock(panel, 'sfx');
  const g2 = h('div', { class: 'audio-list' });
  for (const b of BGM) g2.append(genRow('bgm', b, b.desc + ' · 30초', () => makeBgm(b, 30)));
  const g = h('div', { class: 'audio-list' });
  for (const s of SFX) g.append(genRow('sfx', s, '효과음', () => makeSfx(s)));
  panel.append(section('배경 음악', g2), section('효과음', g),
    h('p', { class: 'muted small' }, '기본 제공 소리는 이 앱이 직접 만들어 내는 거라 저작권 걱정이 없어요.'));
}
function genRow(kind, item, desc, make) {
  const key = kind + ':' + item.id;
  const pb = h('button', { class: 'icon-btn sm', title: '미리 듣기', onclick: e => { e.stopPropagation(); preview(key, make, pb); } }, icon('play', 16));
  return h('div', { class: 'audio-row' }, pb, h('div', { class: 'ar-txt' }, h('b', {}, item.name), h('small', {}, desc)),
    h('button', { class: 'icon-btn sm add', title: '추가', onclick: () => addGen(kind, item, make) }, icon('plus', 18)));
}
let previewEl = null;
async function preview(key, make, btn) {
  document.querySelectorAll('.audio-row .icon-btn:first-child').forEach(b => b.replaceChildren(icon('play', 16)));
  if (previewEl) { previewEl.pause(); const same = previewEl.dataset.key === key; previewEl = null; if (same) return; }
  let blob = audioCache.get(key);
  if (!blob) { blob = await make(); audioCache.set(key, blob); }
  previewEl = new Audio(URL.createObjectURL(blob)); previewEl.dataset.key = key; previewEl.play();
  btn.replaceChildren(icon('pause', 16));
  previewEl.onended = () => btn.replaceChildren(icon('play', 16));
}
export function missingMedia() {
  const info = S.project?.mediaInfo || {};
  const used = new Set(S.project?.clips.map(c => c.mediaId).filter(Boolean));
  return Object.entries(info).filter(([id]) => used.has(id) && !S.media.has(id));
}
// 기본 제공 소리는 다른 기기에서도 똑같이 다시 만들 수 있음
export async function restoreGenerated() {
  for (const [id, info] of missingMedia()) {
    const list = info.kind === 'bgm' ? BGM : info.kind === 'sfx' ? SFX : null;
    const item = list?.find(x => x.name === info.name);
    if (!item) continue;
    const blob = info.kind === 'bgm' ? await makeBgm(item, Math.round(info.duration) || 30) : await makeSfx(item);
    await addBlob(blob, item.name, 'audio', { kind: info.kind, id });
  }
}
async function addGen(kind, item, make) {
  const key = kind + ':' + item.id;
  let blob = audioCache.get(key);
  if (!blob) { blob = await make(); audioCache.set(key, blob); }
  let m = [...S.media.values()].find(x => x.kind === kind && x.name === item.name);
  if (!m) m = await addBlob(blob, item.name, 'audio', { kind });
  if (m) addMediaClip(m, { mode: 'free', time: S.time });
}
