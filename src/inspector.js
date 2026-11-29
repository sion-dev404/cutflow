// 오른쪽 속성 패널
import { S, on, emit, commit, selClip, trackById, setSpeed, defFilter, RATIOS, mediaDur, isAV, projDur } from './store.js';
import { requestDraw, seek, play, FX, drawFilterSample } from './engine.js';
import { FILTERS, FILTER_GROUPS, filterFromPreset } from './filters.js';
import { iconData, loadIcons } from './iconify.js';
import { ANIM_LIST, LOOP_LIST, KB_LIST, TRANSITIONS, TEXT_ANIM_LIST } from './motion.js';
import { OVERLAYS, BACKGROUNDS, PROC_BY_ID } from './procedural.js';
import { icon } from './icons.js';
import { h, clamp, fmtTime, modal } from './ui.js';
import { splitSel, duplicateSel, deleteSel, detachAudio, moveLayer } from './actions.js';
import { SHAPES } from './library.js';
import { FONT_LIST, FONT_CATS, loadFontCss } from './fonts.js';
import { FONT_STACK } from './engine.js';

let root, railEl;
export function initInspector(el, rail) {
  root = el; railEl = rail;
  on('select', render); on('history', render); on('props', render);
  on('focusInspector', () => { const ta = root.querySelector('textarea'); ta?.focus(); });
  render();
}

const live = () => { requestDraw(); emit('livechange'); };
const done = () => commit();

// ---------- 입력 도우미 ----------
function row(label, ...ctl) { return h('label', { class: 'row' }, h('span', { class: 'rl' }, label), ...ctl); }
function range(label, obj, key, { min = 0, max = 100, step = 1, unit = '', mul = 1, set } = {}) {
  const val = () => +(obj[key] * mul).toFixed(step < 1 ? 2 : 0);
  const out = h('input', { class: 'num', type: 'number', value: val(), step });
  const inp = h('input', { type: 'range', min, max, step, value: val() });
  const apply = v => { v = +v; if (!isFinite(v)) return; if (set) set(v / mul); else obj[key] = v / mul; };
  inp.addEventListener('input', () => { apply(inp.value); out.value = inp.value; live(); });
  inp.addEventListener('change', done);
  out.addEventListener('change', () => { apply(out.value); inp.value = out.value; live(); done(); });
  inp.addEventListener('dblclick', () => { /* 두 번 누르면 기본값 */ });
  return h('div', { class: 'row rng' }, h('span', { class: 'rl' }, label), inp, out, unit ? h('span', { class: 'unit' }, unit) : null);
}
function color(label, obj, key) {
  const v = /^#[0-9a-f]{6}$/i.test(obj[key]) ? obj[key] : '#ffffff';
  const inp = h('input', { type: 'color', value: v });
  inp.addEventListener('input', () => { obj[key] = inp.value; live(); });
  inp.addEventListener('change', done);
  return row(label, inp);
}
function select(label, obj, key, opts, after) {
  const s = h('select', { class: 'sel' }, opts.map(([v, t]) => h('option', { value: v, selected: obj[key] === v }, t)));
  s.addEventListener('change', () => { obj[key] = s.value; live(); done(); after?.(); });
  return row(label, s);
}
function toggle(label, obj, key, after) {
  const b = h('input', { type: 'checkbox', checked: !!obj[key] });
  b.addEventListener('change', () => { obj[key] = b.checked; live(); done(); after?.(); });
  return h('label', { class: 'row chk' }, b, h('span', {}, label));
}
function chips(opts, cur, pick) {
  return h('div', { class: 'chips' }, opts.map(([v, t]) =>
    h('button', { class: 'chip' + (cur === v ? ' on' : ''), onclick: e => { pick(v); e.currentTarget.parentNode.querySelectorAll('.chip').forEach(x => x.classList.remove('on')); e.currentTarget.classList.add('on'); live(); done(); } }, t)));
}
function sec(title, open, ...kids) {
  return h('div', { class: 'grp' }, title ? h('h4', {}, title) : null, ...kids);
}
function secOld(title, open, ...kids) {
  const d = h('details', { class: 'isec', open }, h('summary', {}, title), h('div', { class: 'isec-body' }, ...kids));
  return d;
}
function btns(...b) { return h('div', { class: 'btn-row' }, ...b); }
function btn(t, f, cls = '') { return h('button', { class: 'btn sm ' + cls, onclick: f }, t); }

const BLENDS = [['source-over', '보통'], ['multiply', '곱하기'], ['screen', '스크린'], ['overlay', '오버레이'], ['darken', '어둡게'], ['lighten', '밝게'],
  ['color-dodge', '닷지'], ['color-burn', '번'], ['hard-light', '하드 라이트'], ['soft-light', '소프트 라이트'], ['difference', '차이'], ['exclusion', '제외'], ['hue', '색조'], ['saturation', '채도'], ['color', '색상'], ['luminosity', '광도']];



const KIND_NAME = { video: '동영상', image: '사진', audio: '오디오', text: '텍스트', sticker: '이모지', shape: '도형', color: '배경', icon: '스티커·아이콘', overlay: '오버레이' };
const activeTab = {};

function tabsFor(c) {
  const T = (id, ic, label, build) => ({ id, ic, label, build });
  const transform = T('move', 'move', '위치·크기', () => transformSection(c));
  const anim = T('anim', 'motion', '애니메이션', () => animSection(c));
  const timing = T('time', c.kind === 'video' || c.kind === 'audio' ? 'speed' : 'clock', c.kind === 'video' || c.kind === 'audio' ? '속도·시간' : '시간', () => timingSection(c));
  const fx = T('fx', 'textfx', '효과', () => fxSection(c));
  const trans = T('trans', 'transition', '전환', () => transSection(c));
  const lite = T('adjust', 'adjust', '색 보정', () => sec('색 보정', true,
    range('밝기', c.filter, 'brightness', { min: 0, max: 200, unit: '%' }), range('색조 회전', c.filter, 'hue', { min: -180, max: 180, unit: '°' }),
    range('흐림', c.filter, 'blur', { min: 0, max: 40, step: 0.5 }), range('흑백', c.filter, 'grayscale', { min: 0, max: 100, unit: '%' })));
  switch (c.kind) {
    case 'video': return [T('filter', 'filter', '필터', () => filterSection(c)), T('adjust', 'adjust', '색 보정', () => adjustSection(c)), fx, transform, anim, trans, T('chroma', 'drop', '배경 제거', () => chromaSection(c)), timing, T('audio', 'volume', '오디오', () => audioSection(c))];
    case 'image': return [T('filter', 'filter', '필터', () => filterSection(c)), T('adjust', 'adjust', '색 보정', () => adjustSection(c)), fx, transform, anim, trans, T('chroma', 'drop', '배경 제거', () => chromaSection(c)), timing];
    case 'audio': return [T('audio', 'volume', '오디오', () => audioSection(c)), timing];
    case 'text': return [T('text', 'text', '텍스트', () => textSection(c)), transform, anim, trans, lite, timing];
    case 'sticker': return [T('sticker', 'sticker', '이모지', () => sec('이모지', true,
      (() => { const i = h('input', { class: 'inp', value: c.sticker.emoji }); i.addEventListener('input', () => { c.sticker.emoji = i.value || '⭐'; live(); }); i.addEventListener('change', done); return row('이모지', i); })(),
      range('크기', c.sticker, 'size', { min: 40, max: 1200 }))), transform, anim, lite, timing];
    case 'icon': return [T('icon', 'sticker', '스티커', () => iconSection(c)), transform, anim, trans, lite, timing];
    case 'overlay': return [T('ov', 'overlay', '오버레이', () => procSection(c, c.ov, true)), transform, anim, timing];
    case 'shape': return [T('shape', 'shape', '도형', () => sec('도형', true,
      select('모양', c.shape, 'type', SHAPES),
      color('채우기', c.shape, 'fill'), toggle('그라데이션', c.shape, 'grad'), color('두 번째 색', c.shape, 'fill2'),
      range('테두리 두께', c.shape, 'strokeW', { min: 0, max: 60 }), color('테두리 색', c.shape, 'stroke'),
      range('가로', c.shape, 'w', { min: 10, max: 4000 }), range('세로', c.shape, 'h', { min: 4, max: 4000 }))), transform, anim, lite, timing];
    case 'color': return [T('bg', 'bg', '배경', () => (c.bg.type === 'proc' ? procSection(c, c.bg, false) : bgSimple(c))), transform, anim, timing];
  }
  return [timing];
}

export function openProps(open) { document.body.classList.toggle('props-closed', !open); emit('layout'); }

function render() {
  if (!root) return;
  root.innerHTML = '';
  if (railEl) railEl.innerHTML = '';
  const c = selClip();
  if (!c) {
    railEl?.append(h('button', { class: 'prop-btn on', title: '프로젝트 설정', onclick: () => openProps(document.body.classList.contains('props-closed')) }, icon('settings', 20), h('span', {}, '설정')));
    return projectPanel();
  }
  const tabs = tabsFor(c);
  let cur = activeTab[c.kind];
  if (!tabs.find(t => t.id === cur)) cur = tabs[0].id;
  for (const t of tabs) {
    railEl?.append(h('button', { class: 'prop-btn' + (t.id === cur ? ' on' : ''), title: t.label, onclick: () => {
      const closed = document.body.classList.contains('props-closed');
      if (t.id === cur && !closed) { openProps(false); return; }
      activeTab[c.kind] = t.id; openProps(true); render();
    } }, icon(t.ic, 20), h('span', {}, t.label)));
  }
  const m = c.mediaId && S.media.get(c.mediaId);
  root.append(h('div', { class: 'insp-head' },
    h('div', {}, h('b', {}, KIND_NAME[c.kind]), h('div', { class: 'muted small' }, `${fmtTime(c.start)} – ${fmtTime(c.start + c.dur)}`)),
    h('button', { class: 'icon-btn sm', title: '패널 닫기', onclick: () => openProps(false) }, icon('close', 18))));
  root.append(h('div', { class: 'act-row' },
    ibtn('split', '자르기 (S)', splitSel), ibtn('copy', '복제', duplicateSel), ibtn('up', '앞으로 (위 트랙)', () => moveLayer(-1)), ibtn('down', '뒤로 (아래 트랙)', () => moveLayer(1)),
    c.kind === 'video' ? ibtn('detach', '소리 분리', detachAudio) : null, ibtn('trash', '삭제', () => deleteSel(), 'danger')));
  if (m?.credit) root.append(h('div', { class: 'credit' }, icon('info', 14), h('span', {}, `${m.credit.author} · ${m.credit.license} · ${m.credit.source}`),
    m.credit.url ? h('a', { href: m.credit.url, target: '_blank', rel: 'noopener' }, '원본') : null));
  root.append(tabs.find(t => t.id === cur).build());
}
function ibtn(ic, title, f, cls = '') { return h('button', { class: 'icon-btn ' + cls, title, onclick: f }, icon(ic, 19)); }

function groupedChips(list, cur, pick) {
  const out = h('div', {});
  let last = null, row = null;
  for (const it of list) {
    const id = it.id ?? it[0], name = it.name ?? it[1], cat = it.cat ?? it[2];
    if (cat !== last || !row) { if (cat) out.append(h('div', { class: 'sub-cat' }, cat)); row = h('div', { class: 'chips' }); out.append(row); last = cat; }
    row.append(h('button', { class: 'chip' + (cur === id ? ' on' : ''), onclick: e => { pick(id); out.querySelectorAll('.chip').forEach(x => x.classList.remove('on')); e.currentTarget.classList.add('on'); live(); done(); } }, name));
  }
  return out;
}
function bgSimple(c) {
  return sec('배경', true,
    select('종류', c.bg, 'type', [['solid', '단색'], ['linear', '선형 그라데이션'], ['radial', '원형 그라데이션']]),
    color('색 1', c.bg, 'c1'), color('색 2', c.bg, 'c2'), range('각도', c.bg, 'angle', { min: 0, max: 360, unit: '°' }), toggle('움직이게', c.bg, 'animate'));
}
function procSection(c, o, isOverlay) {
  const list = isOverlay ? OVERLAYS : BACKGROUNDS;
  const def = PROC_BY_ID[o.id] || list[0];
  const sel = h('select', { class: 'sel' }, [...new Set(list.map(x => x.cat))].map(cat => h('optgroup', { label: cat }, list.filter(x => x.cat === cat).map(x => h('option', { value: x.id, selected: x.id === o.id }, x.name)))));
  sel.addEventListener('change', () => { o.id = sel.value; const d = PROC_BY_ID[o.id]; if (isOverlay) c.blend = d?.blend || 'source-over'; c.name = d?.name || c.name; live(); done(); render(); });
  const kids = [row(isOverlay ? '종류' : '무늬', sel),
    range(isOverlay ? '양·세기' : '밀도', o, 'amount', { min: 0.2, max: 2.5, step: 0.1 }),
    range('속도', o, 'speed', { min: 0, max: 4, step: 0.1 })];
  if (def.color) {
    kids.push(toggle('색 바꾸기', { get on() { return !!o.color; }, set on(v) { o.color = v ? (o.color || '#ffffff') : null; } }, 'on', render));
    if (o.color) kids.push(color('색', o, 'color'));
  }
  kids.push(btns(btn('무늬 바꿔 보기', () => { o.seed = (o.seed || 0) + 1; live(); done(); })));
  if (isOverlay) kids.push(select('섞는 방식', c, 'blend', BLENDS));
  return sec('', true, ...kids);
}
function transSection(c) {
  const t = c.trans || { type: 'none', dur: 0.8 };
  const kids = [
    h('p', { class: 'muted small' }, '이 클립이 시작될 때 적용돼요. 앞 클립과 바로 이어 붙어 있으면 두 장면이 겹쳐서 바뀌어요.'),
    btns(btn('전환 없음', () => { c.trans = null; live(); done(); render(); }, t.type === 'none' ? 'primary' : '')),
    groupedChips(TRANSITIONS, t.type, v => { c.trans = { type: v, dur: c.trans?.dur || 0.8 }; setTimeout(render, 0); }),
  ];
  if (c.trans) kids.push(range('길이', c.trans, 'dur', { min: 0.2, max: 2.5, step: 0.1, unit: '초' }));
  return sec('', true, ...kids);
}

function chromaSection(c) {
  return sec('', true,
    toggle('배경 지우기(크로마키) 켜기', c.chroma, 'on'),
    btns(btn('초록 화면', () => { c.chroma.color = '#00ff00'; c.chroma.on = true; live(); done(); render(); }), btn('파란 화면', () => { c.chroma.color = '#0047ff'; c.chroma.on = true; live(); done(); render(); })),
    color('지울 색', c.chroma, 'color'), range('허용 범위', c.chroma, 'tol', { min: 0.02, max: 0.9, step: 0.01 }),
    h('p', { class: 'muted small' }, '초록·파란 천 앞에서 찍은 영상의 배경을 투명하게 만들어요. 아래 트랙에 다른 배경을 깔아 보세요.'));
}
function fxSection(c) {
  const byCat = {};
  for (const [id, name, cat] of FX) (byCat[cat] ||= []).push({ id, name });
  const kids = [];
  for (const [cat, items] of Object.entries(byCat)) {
    kids.push(h('div', { class: 'sub-cat' }, cat));
    kids.push(thumbGrid(items, c.fx || 'none', id => { c.fx = id; live(); done(); }, id => 'x:' + id, (cv, it) => drawFilterSample(cv, defFilter(), it.id), 'filter-grid'));
  }
  kids.push(h('p', { class: 'muted small' }, `효과 ${FX.length - 1}종 · 필터·색 보정과 함께 겹쳐서 쓸 수 있어요.`));
  return sec('', true, ...kids);
}function iconSection(c) {
  const I = c.icon;
  const multi = /^(fluent-emoji|noto|flat-color-icons)/.test(I.id);
  return sec('', true,
    h('div', { class: 'icon-prev' }, (() => { const im = h('img', { alt: '' }); const set = () => { const u = iconData(I.id, I.color, 96); if (u) im.src = u; return u; }; if (!set()) loadIcons([I.id]).then(set, () => {}); return im; })(), h('span', { class: 'muted small' }, I.id.split(':')[1].replace(/-/g, ' '))),
    range('크기', I, 'size', { min: 40, max: 1600 }),
    multi ? h('p', { class: 'muted small' }, '여러 색으로 된 스티커예요. 색은 "색 보정"에서 바꿀 수 있어요.')
      : h('div', {}, toggle('색 바꾸기', { get on() { return !!I.color; }, set on(v) { I.color = v ? I.color || '#ffffff' : null; } }, 'on', render), I.color ? color('색', I, 'color') : null));
}

function textSection(c) {
  const T = c.text;
  const ta = h('textarea', { class: 'inp ta', rows: 3, value: T.content });
  ta.addEventListener('input', () => { T.content = ta.value; live(); });
  ta.addEventListener('change', () => { done(); emit('change'); });
  const fontBtn = h('button', { class: 'font-btn', onclick: () => openFontPicker(T.font, async f => { T.font = f; await ensureFont(f); live(); done(); render(); }) }, h('span', {}, FONT_LIST.find(x => x.family === T.font)?.label || T.font), icon('chevron', 16));
  ensureFont(T.font).then(() => { fontBtn.firstChild.style.fontFamily = FONT_STACK(T.font); });
  const style = (k, label) => h('button', { class: 'chip' + (T[k] ? ' on' : ''), onclick: e => { T[k] = !T[k]; e.currentTarget.classList.toggle('on', T[k]); live(); done(); } }, label);
  const align = h('div', { class: 'chips' }, [['left', '왼쪽'], ['center', '가운데'], ['right', '오른쪽']].map(([v, t]) =>
    h('button', { class: 'chip' + (T.align === v ? ' on' : ''), onclick: e => { T.align = v; e.currentTarget.parentNode.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === e.currentTarget)); live(); done(); } }, t)));
  return h('div', {},
    sec('텍스트', true, ta, row('글꼴', fontBtn), h('div', { class: 'chips' }, style('bold', '굵게'), style('italic', '기울임'), style('upper', '대문자')), align,
      range('크기', T, 'size', { min: 10, max: 500 }), color('글자 색', T, 'color'),
      range('자간', T, 'spacing', { min: -10, max: 80 }), range('줄 간격', T, 'lineH', { min: 0.8, max: 3, step: 0.05 })),
    sec('글자 효과', false,
      h('div', { class: 'rl-block' }, '글자 애니메이션'), groupedChips(TEXT_ANIM_LIST, T.anim, v => (T.anim = v)),
      range('외곽선', T, 'stroke', { min: 0, max: 30 }), color('외곽선 색', T, 'strokeColor'),
      range('그림자', T, 'shadow', { min: 0, max: 80 }), color('그림자 색', T, 'shadowColor'),
      toggle('배경 상자', T, 'bg'), color('상자 색', T, 'bgColor'), range('상자 투명도', T, 'bgAlpha', { min: 0, max: 100, mul: 100, unit: '%' }),
      range('상자 여백', T, 'bgPad', { min: 0, max: 120 }), range('상자 둥글게', T, 'bgRadius', { min: 0, max: 200 })));
}

function timingSection(c) {
  const st = h('input', { class: 'num w', type: 'number', step: 0.1, min: 0, value: c.start.toFixed(2) });
  const du = h('input', { class: 'num w', type: 'number', step: 0.1, min: 0.1, value: c.dur.toFixed(2) });
  st.addEventListener('change', () => { c.start = Math.max(0, +st.value || 0); done(); });
  du.addEventListener('change', () => {
    let d = Math.max(0.1, +du.value || 0.1);
    if (isAV(c)) d = Math.min(d, (mediaDur(c) - c.in) / c.speed);
    c.dur = d; du.value = d.toFixed(2); done();
  });
  const kids = [row('시작(초)', st), row('길이(초)', du)];
  if (c.kind === 'video' || c.kind === 'audio') {
    const sp = c.speed;
    kids.push(h('div', { class: 'rl-block' }, '속도'),
      chips([[0.25, '0.25×'], [0.5, '0.5×'], [0.75, '0.75×'], [1, '1×'], [1.5, '1.5×'], [2, '2×'], [4, '4×']], sp, v => { setSpeed(c, v); emit('change'); }),
      range('직접 입력', c, 'speed', { min: 0.1, max: 8, step: 0.05, unit: '×', set: v => { setSpeed(c, v); } }));
  }
  return sec('시간·속도', false, ...kids, btns(btn('재생 헤드로 시작 옮기기', () => { c.start = S.time; done(); })));
}

function transformSection(c) {
  const P = S.project;
  const kids = [
    range('가로 위치', c, 'x', { min: -50, max: 150, mul: 100, unit: '%' }),
    range('세로 위치', c, 'y', { min: -50, max: 150, mul: 100, unit: '%' }),
    range('크기', c, 'scale', { min: 5, max: 400, mul: 100, unit: '%' }),
    range('회전', c, 'rot', { min: -180, max: 180, unit: '°' }),
    range('불투명도', c, 'opacity', { min: 0, max: 100, mul: 100, unit: '%' }),
    btns(
      btn('↔ 좌우 반전', () => { c.flipH = !c.flipH; live(); done(); }),
      btn('↕ 상하 반전', () => { c.flipV = !c.flipV; live(); done(); }),
      btn('⊕ 가운데', () => { c.x = 0.5; c.y = 0.5; live(); done(); render(); }),
      btn('↺ 초기화', () => { Object.assign(c, { x: 0.5, y: 0.5, scale: 1, rot: 0, opacity: 1, flipH: false, flipV: false }); live(); done(); render(); })),
  ];
  if (c.kind === 'video' || c.kind === 'image') {
    kids.unshift(h('div', { class: 'rl-block' }, '화면 맞춤'), chips([['contain', '맞추기'], ['cover', '꽉 채우기'], ['stretch', '늘이기']], c.fit, v => (c.fit = v)));
    kids.push(h('div', { class: 'rl-block' }, '자르기(가장자리)'),
      range('왼쪽', c.crop, 'l', { min: 0, max: 45, mul: 100, unit: '%' }), range('오른쪽', c.crop, 'r', { min: 0, max: 45, mul: 100, unit: '%' }),
      range('위', c.crop, 't', { min: 0, max: 45, mul: 100, unit: '%' }), range('아래', c.crop, 'b', { min: 0, max: 45, mul: 100, unit: '%' }));
  }
  if (c.kind !== 'text') kids.push(range('모서리 둥글게', c, 'radius', { min: 0, max: 540 }));
  if (c.kind === 'video' || c.kind === 'image' || c.kind === 'color') kids.push(range('테두리', c, 'border', { min: 0, max: 60 }), color('테두리 색', c, 'borderColor'));
  kids.push(range('그림자', c, 'shadow', { min: 0, max: 100 }), select('혼합 모드', c, 'blend', BLENDS));
  if (c.kind === 'video' || c.kind === 'image') kids.push(btns(
    btn('화면 속 화면(PIP)', () => { Object.assign(c, { scale: 0.33, x: 0.8, y: 0.78, radius: 30, border: 6, shadow: 30 }); live(); done(); render(); }),
    btn('왼쪽 절반', () => { Object.assign(c, { fit: 'cover', scale: 1, x: 0.25, crop: { l: 0.25, r: 0.25, t: 0, b: 0 } }); live(); done(); render(); }),
    btn('오른쪽 절반', () => { Object.assign(c, { fit: 'cover', scale: 1, x: 0.75, crop: { l: 0.25, r: 0.25, t: 0, b: 0 } }); live(); done(); render(); })));
  return sec('위치·크기', c.kind !== 'video', ...kids);
}

const thumbCache = new Map();
function thumbUrl(key, draw) {
  if (thumbCache.has(key)) return thumbCache.get(key);
  const cv = document.createElement('canvas'); cv.width = 112; cv.height = 70;
  draw(cv); const u = cv.toDataURL('image/jpeg', 0.72); thumbCache.set(key, u); return u;
}
// 썸네일 격자: 처음 보일 때 조금씩 나눠서 그림 (화면이 멈추지 않게)
function thumbGrid(items, cur, pick, keyOf, draw, cls = 'filter-grid') {
  const grid = h('div', { class: cls });
  const imgs = [];
  for (const it of items) {
    const id = it.id;
    const img = h('img', { class: 'fsw-img', alt: '' });
    imgs.push([img, id, it]);
    grid.append(h('button', { class: 'fchip' + (cur === id ? ' on' : ''), title: it.name, onclick: e => { grid.querySelectorAll('.fchip').forEach(x => x.classList.remove('on')); e.currentTarget.classList.add('on'); pick(id, it); } }, h('div', { class: 'fsw' }, img), h('small', {}, it.name)));
  }
  let i = 0;
  const step = () => { const t0 = performance.now(); while (i < imgs.length && performance.now() - t0 < 12) { const [img, id, it] = imgs[i++]; img.src = thumbUrl(keyOf(id), cv => draw(cv, it)); } if (i < imgs.length && grid.isConnected !== false) setTimeout(step, 16); };
  setTimeout(step, 0);
  return grid;
}
const fState = { q: '', group: '전체' };
function filterSection(c) {
  const amt = c.presetAmt ?? 100;
  const items = () => FILTERS.filter(f => (fState.group === '전체' || f.group === fState.group) && (!fState.q || f.name.includes(fState.q)));
  const holder = h('div', {});
  const draw = () => {
    holder.innerHTML = '';
    const q = h('input', { class: 'inp', type: 'search', placeholder: '필터 검색 (예: 따뜻, 흑백, 필름)', value: fState.q, oninput: e => { fState.q = e.target.value; draw(); const el = holder.querySelector('input'); el?.focus(); el?.setSelectionRange(fState.q.length, fState.q.length); } });
    holder.append(q, h('div', { class: 'chips scroll' }, ['전체', ...FILTER_GROUPS].map(g => h('button', { class: 'chip' + (fState.group === g ? ' on' : ''), onclick: () => { fState.group = g; draw(); } }, g))));
    holder.append(thumbGrid(items(), c.preset || 'none', id => { c.preset = id; c.presetAmt = c.presetAmt ?? 100; c.filter = filterFromPreset(id, c.presetAmt); live(); done(); render(); }, id => 'f:' + id, (cv, it) => drawFilterSample(cv, filterFromPreset(it.id, 100))));
    if (!items().length) holder.append(h('p', { class: 'muted small' }, '찾는 필터가 없어요.'));
  };
  draw();
  const amtRow = c.preset && c.preset !== 'none' ? range('강도', c, 'presetAmt', { min: 0, max: 150, unit: '%', set: v => { c.presetAmt = v; c.filter = filterFromPreset(c.preset, v); } }) : null;
  return sec('', true, amtRow, holder, h('p', { class: 'muted tiny' }, `필터 ${FILTERS.length}종 · 세밀한 조절은 "색 보정" 탭에서 해요.`));
}
function adjustSection(c) {
  const f = c.filter;
  return sec('', true,
    h('div', { class: 'rl-block' }, '밝기·색'),
    range('밝기', f, 'brightness', { min: 0, max: 200, unit: '%' }), range('대비', f, 'contrast', { min: 0, max: 200, unit: '%' }), range('채도', f, 'saturate', { min: 0, max: 300, unit: '%' }),
    range('색 온도', f, 'temp', { min: -100, max: 100 }), range('색조 회전', f, 'hue', { min: -180, max: 180, unit: '°' }),
    h('div', { class: 'rl-block' }, '색 입히기'), range('입히는 정도', f, 'tint', { min: 0, max: 100, unit: '%' }), color('입힐 색', f, 'tintColor'),
    h('div', { class: 'rl-block' }, '질감·분위기'),
    range('바랜 느낌', f, 'fade', { min: 0, max: 100, unit: '%' }), range('필름 알갱이', f, 'grain', { min: 0, max: 100, unit: '%' }), range('비네팅', f, 'vignette', { min: 0, max: 100, unit: '%' }), range('흐림', f, 'blur', { min: 0, max: 40, step: 0.5 }),
    range('흑백', f, 'grayscale', { min: 0, max: 100, unit: '%' }), range('세피아', f, 'sepia', { min: 0, max: 100, unit: '%' }), range('반전', f, 'invert', { min: 0, max: 100, unit: '%' }),
    btns(btn('보정 초기화', () => { c.filter = defFilter(); c.preset = 'none'; c.presetAmt = 100; live(); done(); render(); })));
}
function animSection(c) {
  const kids = [
    h('div', { class: 'rl-block' }, '나타날 때'), groupedChips(ANIM_LIST, c.animIn, v => (c.animIn = v)),
    range('나타나는 시간', c, 'animInDur', { min: 0.1, max: 3, step: 0.1, unit: '초' }),
    h('div', { class: 'rl-block' }, '사라질 때'), groupedChips(ANIM_LIST, c.animOut, v => (c.animOut = v)),
    range('사라지는 시간', c, 'animOutDur', { min: 0.1, max: 3, step: 0.1, unit: '초' }),
    h('div', { class: 'rl-block' }, '계속 움직이기'), groupedChips(LOOP_LIST, c.loop, v => (c.loop = v)),
  ];
  if (c.kind === 'video' || c.kind === 'image') kids.push(h('div', { class: 'rl-block' }, '켄 번스 (천천히 움직이는 카메라)'), groupedChips(KB_LIST, c.kb, v => (c.kb = v)));
  kids.push(btns(btn('▶ 미리 보기', () => { seek(c.start); play(); })));
  return sec('', true, ...kids);
}

function audioSection(c) {
  return sec('소리', true,
    toggle('음소거', c, 'muted', () => emit('change')),
    range('볼륨', c, 'volume', { min: 0, max: 200, mul: 100, unit: '%' }),
    range('페이드 인', c, 'fadeIn', { min: 0, max: 10, step: 0.1, unit: '초', set: v => { c.fadeIn = Math.min(v, c.dur / 2); } }),
    range('페이드 아웃', c, 'fadeOut', { min: 0, max: 10, step: 0.1, unit: '초', set: v => { c.fadeOut = Math.min(v, c.dur / 2); } }),
    btns(btn('페이드 적용(1초)', () => { c.fadeIn = c.fadeOut = Math.min(1, c.dur / 2); done(); render(); })));
}

function projectPanel() {
  const P = S.project; if (!P) return;
  const name = h('input', { class: 'inp', value: P.name });
  name.addEventListener('change', () => { P.name = name.value || '제목 없는 동영상'; done(); emit('rename'); });
  const ratios = h('div', { class: 'ratio-grid' }, Object.entries(RATIOS).map(([k, r]) =>
    h('button', { class: 'ratio' + (P.ratio === k ? ' on' : ''), onclick: () => { P.ratio = k; P.w = r.w; P.h = r.h; done(); emit('resize'); render(); } },
      h('div', { class: 'rbox', style: { aspectRatio: `${r.w}/${r.h}` } }), h('small', {}, k))));
  root.append(
    h('div', { class: 'insp-head' }, h('b', {}, '프로젝트')),
    sec('기본 설정', true, row('이름', name), h('div', { class: 'rl-block' }, '화면 비율'), ratios, color('배경색', P, 'bg'),
      h('p', { class: 'muted small' }, `길이 ${fmtTime(projDur())} · 클립 ${P.clips.length}개 · ${P.w}×${P.h}`)),
    sec('사용 방법', true, h('ol', { class: 'howto' },
      h('li', {}, '왼쪽 ', h('b', {}, '내 미디어'), '에서 영상·사진을 가져와요.'),
      h('li', {}, '텍스트·스티커·도형·배경·음악을 눌러 추가해요.'),
      h('li', {}, '타임라인에서 끌어서 옮기고, 양 끝을 끌어 길이를 줄여요.'),
      h('li', {}, '미리보기 화면에서 요소를 끌어 위치·크기·회전을 바꿔요.'),
      h('li', {}, '오른쪽 위 ', h('b', {}, '내보내기'), '로 동영상 파일을 저장해요.'))),
    sec('단축키', false, h('div', { class: 'keys' },
      ...[['Space', '재생/정지'], ['S', '자르기'], ['Delete', '삭제'], ['Shift+Delete', '당겨 삭제'], ['Ctrl+Z / Ctrl+Y', '되돌리기 / 다시'],
        ['Ctrl+C / Ctrl+V', '복사 / 붙여넣기'], ['Ctrl+D', '복제'], ['← / →', '1프레임 이동'], ['Shift+← / →', '1초 이동'], ['Home / End', '처음 / 끝'],
        ['+ / -', '타임라인 확대/축소'], ['Esc', '선택 해제']].map(([k, d]) => h('div', { class: 'key' }, h('kbd', {}, k), h('span', {}, d))))),
  );
}

const fontPromises = new Map();
export function ensureFont(f) {
  if (!f) return Promise.resolve();
  if (!fontPromises.has(f)) {
    fontPromises.set(f, (async () => { await loadFontCss(f); try { await document.fonts.load(`400 40px "${f}"`, '가A'); await document.fonts.load(`800 40px "${f}"`, '가A'); } catch {} requestDraw(); })());
  }
  return fontPromises.get(f);
}

// 글꼴 선택창: 검색 + 분류, 보이는 글꼴만 불러와서 그 글꼴로 미리 보여줌
function openFontPicker(current, pick) {
  let cat = '전체', q = '';
  const list = h('div', { class: 'font-list' });
  const search = h('input', { class: 'inp', type: 'search', placeholder: '글꼴 검색 (예: 고딕, 손글씨, bold)', oninput: e => { q = e.target.value.toLowerCase(); draw(); } });
  const chipsEl = h('div', { class: 'chips scroll' });
  let io = null;
  const close = modal({ title: `글꼴 ${FONT_LIST.length}종`, wide: true, body: h('div', { class: 'font-picker' }, search, chipsEl, list), actions: [{ label: '닫기' }] });
  function drawChips() {
    chipsEl.innerHTML = '';
    for (const c of ['전체', ...FONT_CATS]) chipsEl.append(h('button', { class: 'chip' + (cat === c ? ' on' : ''), onclick: () => { cat = c; drawChips(); draw(); } }, c));
  }
  function draw() {
    io?.disconnect(); list.innerHTML = '';
    io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); const f = e.target.dataset.family; ensureFont(f).then(() => { e.target.style.fontFamily = FONT_STACK(f); }); } }, { root: list, rootMargin: '120px' });
    for (const f of FONT_LIST.filter(x => (cat === '전체' || x.cat === cat) && (!q || x.family.toLowerCase().includes(q) || x.label.toLowerCase().includes(q) || x.cat.includes(q)))) {
      const row = h('button', { class: 'font-row' + (current === f.family ? ' on' : ''), 'data-family': f.family, onclick: () => { pick(f.family); close(); } }, h('span', { class: 'font-sample' }, '가나다라 ABC abc 123'), h('small', {}, f.label + (f.label !== f.family ? ' · ' + f.family : '') + ' · ' + f.cat));
      list.append(row); io.observe(row);
    }
  }
  drawChips(); draw(); setTimeout(() => search.focus(), 50);
}
