// 왼쪽 자료실: 미디어, 녹화, 텍스트, 스티커, 도형, 배경, 오디오
import { S, on, emit, commit } from './store.js';
import { h, toast, fmtTime, confirmBox } from './ui.js';
import { importFiles, deleteMedia, addBlob, canRecord, startRecording } from './media.js';
import { addMediaClip, addElement } from './actions.js';
import { SFX, BGM, makeSfx, makeBgm } from './sounds.js';
import { FONT_STACK, shapePath } from './engine.js';

export const FONTS = [
  ['Noto Sans KR', '본고딕'], ['Black Han Sans', '검은고딕'], ['Do Hyeon', '도현'], ['Jua', '주아'],
  ['Gowun Dodum', '고운돋움'], ['Nanum Myeongjo', '나눔명조'], ['Nanum Pen Script', '나눔손글씨 펜'],
  ['Nanum Brush Script', '나눔손글씨 붓'], ['Gaegu', '개구'], ['Sunflower', '해바라기'], ['Yeon Sung', '연성'],
  ['Gamja Flower', '감자꽃'], ['Hi Melody', '하이멜로디'], ['Dongle', '동글'], ['Gugi', '구기'],
  ['East Sea Dokdo', '동해 독도'], ['Song Myung', '송명'], ['Stylish', '스타일리시'], ['Poor Story', '푸어스토리'],
  ['IBM Plex Sans KR', 'IBM 플렉스'], ['Bagel Fat One', '베이글'], ['Orbit', '오르빗'],
  ['Montserrat', 'Montserrat'], ['Bebas Neue', 'Bebas Neue'], ['Pacifico', 'Pacifico'], ['Lobster', 'Lobster'],
  ['Permanent Marker', 'Permanent Marker'], ['Press Start 2P', 'Press Start 2P'], ['Playfair Display', 'Playfair'], ['Oswald', 'Oswald'],
];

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

export const SHAPES = [
  ['rect', '사각형'], ['round', '둥근 사각'], ['circle', '원'], ['ring', '고리'], ['triangle', '삼각형'], ['diamond', '마름모'],
  ['hexagon', '육각형'], ['star', '별'], ['heart', '하트'], ['arrow', '화살표'], ['line', '선'], ['bubble', '말풍선'],
  ['plus', '더하기'], ['frame', '테두리'], ['progress', '진행 막대'],
];

const SOLIDS = ['#000000', '#ffffff', '#1f2937', '#ef4444', '#f97316', '#facc15', '#22c55e', '#14b8a6', '#3b82f6', '#6366f1', '#a855f7', '#ec4899', '#fde2e4', '#e2f0cb', '#cde7f0', '#fff1c1'];
const GRADS = [
  ['#7c5cff', '#22d3ee'], ['#ff6a88', '#ff99ac'], ['#f6d365', '#fda085'], ['#43e97b', '#38f9d7'], ['#4facfe', '#00f2fe'], ['#fa709a', '#fee140'],
  ['#30cfd0', '#330867'], ['#a18cd1', '#fbc2eb'], ['#ff0844', '#ffb199'], ['#0f2027', '#2c5364'], ['#232526', '#414345'], ['#ee9ca7', '#ffdde1'],
  ['#ff512f', '#dd2476'], ['#1d976c', '#93f9b9'], ['#141e30', '#243b55'], ['#f7971e', '#ffd200'],
];

let panel, activeTab = 'media';
const TABS = [
  ['media', '📁', '내 미디어'], ['record', '⏺️', '녹화'], ['text', 'T', '텍스트'], ['sticker', '😀', '스티커'],
  ['shape', '◆', '도형'], ['bg', '🎨', '배경'], ['audio', '🎵', '오디오'],
];
export const LIB_TABS = TABS;

export function initLibrary(rail, body) {
  panel = body;
  rail.innerHTML = '';
  for (const [id, ic, label] of TABS) {
    rail.append(h('button', { class: 'rail-btn' + (id === activeTab ? ' on' : ''), 'data-tab': id, onclick: () => showTab(id) }, h('i', {}, ic), h('span', {}, label)));
  }
  on('media', () => activeTab === 'media' && renderTab());
  renderTab();
}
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
}

function addText(p, opt) {
  const { t, name, ...rest } = p;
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

function renderTab() {
  if (!panel) return;
  panel.innerHTML = '';
  panel.append(h('div', { class: 'lib-title' }, TABS.find(t => t[0] === activeTab)[2]));
  ({ media: tabMedia, record: tabRecord, text: tabText, sticker: tabSticker, shape: tabShape, bg: tabBg, audio: tabAudio })[activeTab]();
}

function tabMedia() {
  const inp = h('input', { type: 'file', multiple: true, accept: 'video/*,image/*,audio/*', style: { display: 'none' }, onchange: async e => { const ms = await importFiles(e.target.files); e.target.value = ''; if (ms.length === 1) addMediaClip(ms[0]); } });
  panel.append(inp, h('button', { class: 'btn primary big', onclick: () => inp.click() }, '＋ 미디어 가져오기'),
    h('p', { class: 'muted small' }, '영상·사진·음악 파일을 고르거나 화면에 끌어다 놓으세요. 파일은 이 기기 안에만 저장돼요.'));
  const missing = missingMedia().filter(([, i]) => i.kind !== 'sfx' && i.kind !== 'bgm');
  if (missing.length) {
    const box = h('div', { class: 'missing-box' }, h('b', {}, `⚠️ 원본 파일 ${missing.length}개가 이 기기에 없어요`),
      h('p', { class: 'muted small' }, '다른 기기에서 만든 프로젝트예요. 같은 파일을 골라 주면 다시 연결돼요.'));
    for (const [id, info] of missing) {
      const pick = h('input', { type: 'file', accept: info.type + '/*', style: { display: 'none' }, onchange: async e => {
        const f = e.target.files[0]; if (!f) return;
        const m = await addBlob(f, info.name, info.type, { id });
        if (m) { toast(`"${info.name}" 다시 연결했어요`); commit(); }
      } });
      box.append(h('div', { class: 'missing-row' }, pick, h('span', {}, (info.type === 'video' ? '🎬 ' : info.type === 'audio' ? '🎵 ' : '🖼️ ') + info.name),
        h('button', { class: 'btn sm', onclick: () => pick.click() }, '파일 연결')));
    }
    panel.append(box);
  }
  const items = [...S.media.values()].filter(m => m.kind !== 'sfx' && m.kind !== 'bgm').sort((a, b) => b.added - a.added);
  if (!items.length) { panel.append(h('div', { class: 'empty-box' }, '🎞️', h('p', {}, '아직 가져온 미디어가 없어요'))); return; }
  const grid = h('div', { class: 'media-grid' });
  for (const m of items) {
    const card = drag(h('div', { class: 'media-card', title: m.name },
      h('div', { class: 'mthumb', style: m.poster ? { backgroundImage: `url(${m.poster})` } : {} }, m.type === 'audio' ? '🎵' : '',
        h('span', { class: 'mdur' }, m.type === 'image' ? '사진' : fmtTime(m.duration, false))),
      h('div', { class: 'mname' }, m.name),
      h('div', { class: 'mact' },
        h('button', { class: 'mini add', title: '타임라인에 추가', onclick: e => { e.stopPropagation(); addMediaClip(m); } }, '＋'),
        h('button', { class: 'mini', title: '삭제', onclick: async e => {
          e.stopPropagation();
          const used = S.project.clips.some(c => c.mediaId === m.id);
          if (used && !(await confirmBox('미디어 삭제', '타임라인에서 쓰는 클립도 함께 지워져요.', '삭제'))) return;
          if (used) { S.project.clips = S.project.clips.filter(c => c.mediaId !== m.id); commit(); }
          deleteMedia(m.id);
        } }, '🗑️')),
    ), { type: 'media', id: m.id });
    card.addEventListener('dblclick', () => addMediaClip(m));
    grid.append(card);
  }
  panel.append(grid);
}

let recState = null;
function tabRecord() {
  const opts = [
    ['camera', '📷', '카메라 녹화', '웹캠/휴대폰 카메라로 찍어요'],
    ['screen', '🖥️', '화면 녹화', '컴퓨터 화면을 녹화해요'],
    ['mic', '🎙️', '목소리 녹음', '내레이션을 녹음해요'],
  ];
  if (recState) {
    const sec = h('b', { class: 'rec-time' }, '0:00');
    const tick = setInterval(() => { if (!document.body.contains(sec)) return clearInterval(tick); sec.textContent = fmtTime((performance.now() - recState.started) / 1000, false); }, 250);
    const vid = recState.kind !== 'mic' ? h('video', { class: 'rec-preview', autoplay: true, muted: true, playsinline: true }) : h('div', { class: 'rec-mic' }, '🎙️');
    if (vid.tagName === 'VIDEO') { vid.muted = true; vid.srcObject = recState.stream; }
    panel.append(section('', vid, h('div', { class: 'rec-row' }, h('span', { class: 'rec-dot' }), '녹화 중 ', sec),
      h('button', { class: 'btn danger big', onclick: stopRec }, '■ 녹화 끝내기')));
    return;
  }
  for (const [k, ic, t, d] of opts) {
    panel.append(h('button', { class: 'rec-card', disabled: !canRecord[k], onclick: () => beginRec(k) },
      h('i', {}, ic), h('div', {}, h('b', {}, t), h('small', {}, canRecord[k] ? d : '이 기기/브라우저에서는 쓸 수 없어요'))));
  }
  panel.append(h('p', { class: 'muted small' }, '녹화가 끝나면 내 미디어에 저장되고 타임라인에 바로 들어가요.'));
}
async function beginRec(kind) {
  try {
    const r = await startRecording(kind);
    recState = { ...r, kind };
    r.onEnded(stopRec);
    renderTab();
  } catch (e) { toast('녹화를 시작할 수 없어요. 권한을 허용했는지 확인해 주세요.'); console.warn(e); }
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

function tabText() {
  const grid = h('div', { class: 'preset-grid' });
  TEXT_PRESETS.forEach((p, i) => {
    const t = p.t;
    const st = {
      fontFamily: FONT_STACK(t.font || 'Noto Sans KR'), fontWeight: t.bold === false ? 400 : 800,
      color: t.color && !t.color.includes('rgba(0,0,0,0)') ? t.color : '#fff', fontStyle: t.italic ? 'italic' : 'normal',
      background: t.bg ? t.bgColor || '#000' : 'transparent', borderRadius: t.bg ? '12px' : 0, padding: t.bg ? '2px 8px' : 0,
      WebkitTextStroke: t.stroke ? `1px ${t.strokeColor || '#000'}` : '', textShadow: t.shadow ? `0 0 8px ${t.shadowColor || '#000'}` : '',
    };
    grid.append(drag(h('button', { class: 'preset-card', onclick: () => addText(p) },
      h('div', { class: 'pv', style: st }, t.content.split('\n')[0].slice(0, 12)), h('small', {}, p.name)), { type: 'text', i }));
  });
  panel.append(h('button', { class: 'btn primary big', onclick: () => addText({ t: {} }) }, '＋ 기본 텍스트 추가'), section('텍스트 스타일', grid));
}

function tabSticker() {
  const search = h('input', { class: 'inp', placeholder: '이모지를 직접 붙여넣어도 돼요 (예: 🐣)', onkeydown: e => {
    if (e.key === 'Enter' && e.target.value.trim()) { addElement('sticker', { sticker: { emoji: e.target.value.trim() }, dur: 3, animIn: 'pop' }); e.target.value = ''; }
  } });
  panel.append(search);
  for (const [cat, str] of Object.entries(EMOJI)) {
    const g = h('div', { class: 'emoji-grid' });
    const seg = typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(str)].map(s => s.segment) : [...str];
    for (const e of seg) {
      if (!e.trim() || e === '️') continue;
      g.append(drag(h('button', { class: 'emoji', onclick: () => addElement('sticker', { sticker: { emoji: e }, dur: 3, animIn: 'pop' }) }, e), { type: 'sticker', emoji: e }));
    }
    panel.append(section(cat, g));
  }
}

function tabShape() {
  const g = h('div', { class: 'shape-grid' });
  for (const [type, name] of SHAPES) {
    const cv = h('canvas', { width: 80, height: 60 });
    const x = cv.getContext('2d');
    {
      x.translate(40, 30);
      shapePath(x, type, type === 'line' || type === 'progress' ? 64 : 48, type === 'line' ? 20 : type === 'progress' ? 12 : 44, 0.6, 1);
      x.fillStyle = '#a78bfa'; x.fill('evenodd');
    }
    g.append(drag(h('button', { class: 'shape-card', onclick: () => addShape(type) }, cv, h('small', {}, name)), { type: 'shape', shape: type }));
  }
  panel.append(section('도형·장식', g), h('p', { class: 'muted small' }, '진행 막대는 클립 길이에 맞춰 차오르는 애니메이션이 들어가요.'));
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
    h('p', { class: 'muted small' }, '배경은 맨 아래 트랙에 들어가요. 사진·영상이 화면을 다 채우지 않을 때 빈 곳을 채워 줘요.'));
}

const audioCache = new Map();
function tabAudio() {
  const g = h('div', { class: 'sfx-grid' });
  for (const s of SFX) {
    const play = h('button', { class: 'mini', title: '미리 듣기', onclick: e => { e.stopPropagation(); preview('sfx:' + s.id, () => makeSfx(s)); } }, '▶');
    g.append(h('div', { class: 'sfx-card', onclick: () => addGen('sfx', s, () => makeSfx(s)) }, h('i', {}, s.icon), h('span', {}, s.name), play));
  }
  const g2 = h('div', { class: 'bgm-list' });
  for (const b of BGM) {
    const play = h('button', { class: 'mini', title: '미리 듣기', onclick: e => { e.stopPropagation(); preview('bgm:' + b.id, () => makeBgm(b, 30)); } }, '▶');
    g2.append(h('div', { class: 'bgm-card', onclick: () => addGen('bgm', b, () => makeBgm(b, 30)) }, h('i', {}, b.icon), h('div', {}, h('b', {}, b.name), h('small', {}, b.desc + ' · 30초')), play));
  }
  panel.append(section('배경 음악 (무료·저작권 없음)', g2), section('효과음', g),
    h('p', { class: 'muted small' }, '모든 소리는 이 기기에서 직접 만들어지므로 어디에 올려도 저작권 걱정이 없어요.'));
}
let previewEl = null;
async function preview(key, make) {
  if (previewEl) { previewEl.pause(); const same = previewEl.dataset.key === key; previewEl = null; if (same) return; }
  let blob = audioCache.get(key);
  if (!blob) { toast('소리 만드는 중…', 1000); blob = await make(); audioCache.set(key, blob); }
  previewEl = new Audio(URL.createObjectURL(blob)); previewEl.dataset.key = key; previewEl.play();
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
  toast(`"${item.name}" 추가하는 중…`, 1200);
  const key = kind + ':' + item.id;
  let blob = audioCache.get(key);
  if (!blob) { blob = await make(); audioCache.set(key, blob); }
  let m = [...S.media.values()].find(x => x.kind === kind && x.name === item.name);
  if (!m) m = await addBlob(blob, item.name, 'audio', { kind });
  if (m) addMediaClip(m, { mode: 'free', time: S.time });
}
