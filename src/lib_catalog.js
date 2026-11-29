// 왼쪽 자료실의 "템플릿"·"텍스트" 탭: 수백 개를 분류·검색해서 보여줌 (화면에 보일 때만 미리보기를 그려요)
import { S, defText, makeClip } from './store.js';
import { renderFrame, preloadIcons } from './engine.js';
import { TEMPLATES as BASE_TEMPLATES, applyTemplate } from './templates.js';
import { GEN_TEMPLATES, TEMPLATE_CATS, PALETTES } from './catalog_tpl.js';
import { TEXT_STYLES, TEXT_CATS, TEXT_COLORS } from './catalog_text.js';
import { ensureFont } from './inspector.js';
import { h } from './ui.js';
import { icon } from './icons.js';

function withProject(P, fn) { const real = S.project; S.project = P; try { fn(); } finally { S.project = real; } }
const dim = () => ({ w: S.project?.w || 1920, h: S.project?.h || 1080 });

// 화면에 들어올 때 한 번만 그리는 도우미
let io = null, ioRoot = null;
function lazy(el, root, fn) {
  if (!io || ioRoot !== root) { io?.disconnect(); ioRoot = root; io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); e.target.__draw?.(); } }, { root, rootMargin: '200px' }); }
  el.__draw = fn; io.observe(el);
}
const scroller = panel => panel.closest('.lib') || panel;

// ---------- 템플릿 ----------
const tState = { cat: '전체', pal: '전체', q: '' };
function templateIcons(tp) { return tp.items.filter(i => i.kind === 'icon').map(i => i.icon); }
function drawTpl(cv, tp) {
  const { w, h: hh } = dim();
  const items = tp.items.map(spec => { const { kind, layer, ...rest } = spec; return makeClip(kind, { ...JSON.parse(JSON.stringify(rest)), start: rest.start || 0, dur: rest.dur ?? tp.dur }); });
  const tracks = items.map((c, i) => { c.track = 't' + i; return { id: 't' + i, kind: 'visual' }; }).reverse();
  withProject({ w, h: hh, bg: '#2a2833', tracks, clips: items }, () => renderFrame(cv.getContext('2d'), cv.width, cv.height, Math.min(tp.dur - 0.3, Math.max(1.2, tp.dur * 0.62))));
}
function tplFonts(tp) { return tp.items.filter(i => i.kind === 'text').map(i => i.text.font || 'Noto Sans KR'); }

export function renderTemplateTab(panel, rerender) {
  const all = [...BASE_TEMPLATES.map(t => ({ ...t, cat: '추천', pal: '' })), ...GEN_TEMPLATES.map(t => ({ ...t, pal: t.name.split(' · ').pop() }))];
  const cats = ['추천', ...TEMPLATE_CATS];
  const q = h('input', { class: 'inp search', type: 'search', placeholder: '템플릿 검색 (예: 인트로, 세일, 생일)', value: tState.q, oninput: e => { tState.q = e.target.value; draw(); } });
  const pals = h('div', { class: 'pal-row' }, [h('button', { class: 'pal-all' + (tState.pal === '전체' ? ' on' : ''), onclick: () => { tState.pal = '전체'; rerender(); } }, '모든 색'),
    ...PALETTES.map(p => h('button', { class: 'pal-dot' + (tState.pal === p.n ? ' on' : ''), title: p.n, style: { background: `linear-gradient(135deg, ${p.bg1}, ${p.bg2})`, borderColor: p.acc }, onclick: () => { tState.pal = p.n; rerender(); } }))]);
  panel.append(h('p', { class: 'muted small' }, '누르면 지금 재생 위치에 들어가요. 글자·색은 마음대로 바꿀 수 있어요.'),
    h('div', { class: 'search-row' }, icon('zoomIn', 18), q),
    h('div', { class: 'chips scroll' }, ['전체', ...cats].map(c => h('button', { class: 'chip' + (tState.cat === c ? ' on' : ''), onclick: () => { tState.cat = c; rerender(); } }, c))), pals);
  const count = h('p', { class: 'muted tiny' });
  const grid = h('div', { class: 'tpl-grid' });
  panel.append(grid, count);
  function draw() {
    grid.innerHTML = '';
    const list = all.filter(t => (tState.cat === '전체' || t.cat === tState.cat) && (tState.pal === '전체' || t.pal === tState.pal || t.cat === '추천') && (!tState.q || t.name.includes(tState.q) || t.cat.includes(tState.q)));
    count.textContent = `템플릿 ${list.length}종 (전체 ${all.length}종)`;
    const { w, h: hh } = dim();
    for (const tp of list) {
      const cv = h('canvas', { width: 240, height: Math.round(240 * hh / w) });
      const card = h('button', { class: 'tpl-card', title: tp.name, onclick: () => applyTemplate(tp) }, h('div', { class: 'tpl-thumb' }, cv), h('small', {}, tp.name));
      grid.append(card);
      lazy(card, scroller(panel), () => {
        try { drawTpl(cv, tp); } catch (e) { /* 글꼴·아이콘이 아직이면 다시 그림 */ }
        const ics = templateIcons(tp), fonts = [...new Set(tplFonts(tp))];
        Promise.all([...fonts.map(f => ensureFont(f)), preloadIcons(ics)]).then(() => { try { drawTpl(cv, tp); } catch {} });
      });
    }
    if (!list.length) grid.append(h('p', { class: 'muted small' }, '찾는 템플릿이 없어요.'));
  }
  draw();
}

// ---------- 텍스트 ----------
const xState = { cat: '전체', color: '전체', q: '' };
function drawTextThumb(cv, st) {
  const t = { ...defText(), ...st.t, content: '가나다 Aa', size: Math.min(st.t.size || 110, 150) * 3 };
  const c = makeClip('text', { start: 0, dur: 2.4, text: t, ...(st.extra || {}), x: 0.5, y: 0.5, rot: 0, animIn: 'none', loop: 'none' });
  c.track = 't';
  withProject({ w: 1920, h: Math.round(1920 * cv.height / cv.width), bg: '#2b2a33', tracks: [{ id: 't', kind: 'visual' }], clips: [c] }, () => renderFrame(cv.getContext('2d'), cv.width, cv.height, 2.2));
}
export function renderTextTab(panel, rerender, base) {
  const { TEXT_PRESETS, addText } = base;
  const all = [...TEXT_PRESETS.map((p, i) => ({ id: 'p' + i, name: p.name, cat: '추천', color: '', t: p.t, extra: { ...p, t: undefined, name: undefined } })), ...TEXT_STYLES];
  const q = h('input', { class: 'inp search', type: 'search', placeholder: '스타일 검색 (예: 네온, 손글씨, 박스)', value: xState.q, oninput: e => { xState.q = e.target.value; draw(); } });
  const dots = h('div', { class: 'pal-row' }, [h('button', { class: 'pal-all' + (xState.color === '전체' ? ' on' : ''), onclick: () => { xState.color = '전체'; rerender(); } }, '모든 색'),
    ...TEXT_COLORS.map(c => h('button', { class: 'pal-dot' + (xState.color === c.n ? ' on' : ''), title: c.n, style: { background: `linear-gradient(135deg, ${c.a}, ${c.b})`, borderColor: c.b }, onclick: () => { xState.color = c.n; rerender(); } }))]);
  panel.append(h('button', { class: 'btn primary big', onclick: () => addText({ t: {} }) }, icon('plus', 18), '기본 텍스트 추가'),
    h('div', { class: 'search-row' }, icon('zoomIn', 18), q),
    h('div', { class: 'chips scroll' }, ['전체', '추천', ...TEXT_CATS].map(c => h('button', { class: 'chip' + (xState.cat === c ? ' on' : ''), onclick: () => { xState.cat = c; rerender(); } }, c))), dots);
  const count = h('p', { class: 'muted tiny' });
  const grid = h('div', { class: 'preset-grid' });
  panel.append(grid, count);
  function draw() {
    grid.innerHTML = '';
    const list = all.filter(s => (xState.cat === '전체' || s.cat === xState.cat) && (xState.color === '전체' || s.color === xState.color || s.cat === '추천') && (!xState.q || s.name.includes(xState.q) || (s.t.font || '').toLowerCase().includes(xState.q.toLowerCase())));
    count.textContent = `텍스트 스타일 ${list.length}종 (전체 ${all.length}종)`;
    for (const st of list) {
      const cv = h('canvas', { width: 220, height: 86 });
      const card = h('button', { class: 'preset-card', title: `${st.name} · ${st.t.font || ''}`, onclick: () => addText({ t: { ...st.t, content: st.t.content || '텍스트를 입력하세요' }, ...(st.extra || {}) }) }, h('div', { class: 'pv' }, cv), h('small', {}, st.name));
      grid.append(card);
      lazy(card, scroller(panel), () => {
        try { drawTextThumb(cv, st); } catch {}
        Promise.resolve(ensureFont(st.t.font || 'Noto Sans KR')).then(() => { try { drawTextThumb(cv, st); } catch {} });
      });
    }
    if (!list.length) grid.append(h('p', { class: 'muted small' }, '찾는 스타일이 없어요.'));
  }
  draw();
}
