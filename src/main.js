import './style.css';
import { S, on, emit, db, clearListeners, newProject, RATIOS, resetHistory, saveNow, setThumbProvider, undo, redo, canUndo, canRedo, select, selClip } from './store.js';
import { loadProjectMedia, importFiles } from './media.js';
import { play, pause, toggle, seek, requestDraw, disposeAll, renderFrame, setMasterVolume } from './engine.js';
import { initTimeline, fitZoom, render as renderTimeline } from './timeline.js';
import { initLibrary, showTab, LIB_TABS, FONTS } from './library.js';
import { initInspector, ensureFont } from './inspector.js';
import { initPreview, fit } from './preview.js';
import { openExport } from './exporter.js';
import { splitSel, deleteSel, duplicateSel, copySel, paste, addMediaClip, stepFrame } from './actions.js';
import { h, $, fmtTime, toast, confirmBox, promptBox } from './ui.js';
import { projDur } from './store.js';

const app = $('#app');

// 글꼴 (구글 폰트)
const fam = FONTS.map(([f]) => 'family=' + f.replace(/ /g, '+') + (['Noto Sans KR', 'IBM Plex Sans KR', 'Montserrat', 'Playfair Display', 'Oswald', 'Gowun Dodum', 'Nanum Myeongjo', 'Orbit'].includes(f) ? ':wght@400;800' : '')).join('&');
document.head.append(h('link', { rel: 'stylesheet', href: `https://fonts.googleapis.com/css2?${fam}&display=swap` }));

// ---------- 첫 화면 ----------
async function showHome() {
  pause(); disposeAll();
  S.project = null; S.sel = null;
  document.body.classList.remove('editing');
  app.innerHTML = '';
  let list = [];
  try { list = (await db.all('projects')).sort((a, b) => b.updated - a.updated); } catch (e) { console.warn(e); }
  const ratios = h('div', { class: 'new-grid' }, Object.entries(RATIOS).map(([k, r]) =>
    h('button', { class: 'new-card', onclick: () => createProject(k) },
      h('div', { class: 'new-frame' }, h('div', { class: 'rbox', style: { aspectRatio: `${r.w}/${r.h}` } }, k)),
      h('b', {}, r.label), h('small', {}, r.hint))));
  const projects = h('div', { class: 'proj-grid' });
  for (const p of list) {
    projects.append(h('div', { class: 'proj-card', onclick: () => openProject(p.id) },
      h('div', { class: 'proj-thumb', style: p.thumb ? { backgroundImage: `url(${p.thumb})` } : {} }, h('span', { class: 'ratio-tag' }, p.ratio)),
      h('div', { class: 'proj-info' },
        h('b', {}, p.name),
        h('small', {}, new Date(p.updated).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' }) + ` · ${fmtTime(p.clips.reduce((m, c) => Math.max(m, c.start + c.dur), 0), false)}`)),
      h('div', { class: 'proj-act' },
        h('button', { class: 'mini', title: '이름 바꾸기', onclick: async e => { e.stopPropagation(); const n = await promptBox('이름 바꾸기', p.name); if (n) { p.name = n; await db.put('projects', p); showHome(); } } }, '✏️'),
        h('button', { class: 'mini', title: '복사본 만들기', onclick: async e => { e.stopPropagation(); await duplicateProject(p); showHome(); } }, '⧉'),
        h('button', { class: 'mini', title: '삭제', onclick: async e => {
          e.stopPropagation();
          if (!(await confirmBox('프로젝트 삭제', `"${p.name}"을(를) 삭제할까요? 되돌릴 수 없어요.`, '삭제'))) return;
          for (const m of await db.byProject(p.id)) await db.del('media', m.id);
          await db.del('projects', p.id); showHome();
        } }, '🗑️'))));
  }
  app.append(h('div', { class: 'home' },
    h('header', { class: 'home-head' }, h('div', { class: 'logo' }, h('span', { class: 'logo-mark' }, '▶'), '컷플로우'), h('span', { class: 'muted' }, '무료 · 설치 없이 · 모든 기기에서')),
    h('section', { class: 'hero' }, h('h1', {}, '누구나 쉽게 만드는 동영상'),
      h('p', {}, '자르기·자막·스티커·필터·전환·배경음악·크로마키·녹화까지. 워터마크도, 회원가입도, 요금도 없어요. 파일은 서버로 올라가지 않고 이 기기에만 저장돼요.')),
    h('h2', {}, '새 동영상 만들기'), ratios,
    h('h2', {}, `내 프로젝트 ${list.length ? `(${list.length})` : ''}`),
    list.length ? projects : h('div', { class: 'empty-box' }, '🎬', h('p', {}, '아직 만든 프로젝트가 없어요. 위에서 화면 비율을 골라 시작해 보세요!')),
    h('footer', { class: 'home-foot muted small' }, '컷플로우 — 브라우저에서 바로 돌아가는 무료 동영상 편집기. 홈 화면에 추가하면 앱처럼 쓸 수 있어요.'),
  ));
}

async function createProject(ratio) {
  const p = newProject(ratio);
  await db.put('projects', p);
  location.hash = '#/edit/' + p.id;
}
async function duplicateProject(p) {
  const np = JSON.parse(JSON.stringify(p));
  np.id = Math.random().toString(36).slice(2, 12); np.name = p.name + ' (복사본)'; np.updated = Date.now();
  const map = {};
  for (const m of await db.byProject(p.id)) {
    const nid = Math.random().toString(36).slice(2, 12); map[m.id] = nid;
    await db.put('media', { ...m, id: nid, projectId: np.id });
  }
  for (const c of np.clips) if (c.mediaId) c.mediaId = map[c.mediaId] || c.mediaId;
  await db.put('projects', np);
}

async function openProject(id) {
  if (location.hash !== '#/edit/' + id) { location.hash = '#/edit/' + id; return; }
  const p = await db.get('projects', id).catch(() => null);
  if (!p) { toast('프로젝트를 찾을 수 없어요'); location.hash = ''; return; }
  S.project = p; S.sel = null; S.time = 0;
  await loadProjectMedia(p.id);
  buildEditor();
  resetHistory();
  for (const c of p.clips) if (c.kind === 'text') ensureFont(c.text.font);
  setTimeout(() => { fitZoom(); seek(0); }, 50);
}

// ---------- 편집 화면 ----------
function buildEditor() {
  clearListeners();
  document.body.classList.add('editing');
  app.innerHTML = '';
  const name = h('button', { class: 'proj-name', title: '이름 바꾸기', onclick: async () => { const n = await promptBox('프로젝트 이름', S.project.name); if (n) { S.project.name = n; name.textContent = n; saveNow(); } } }, S.project.name);
  on('rename', () => (name.textContent = S.project?.name || ''));
  const undoB = h('button', { class: 'icon-btn', title: '되돌리기 (Ctrl+Z)', onclick: undo }, '↶');
  const redoB = h('button', { class: 'icon-btn', title: '다시 하기 (Ctrl+Y)', onclick: redo }, '↷');
  const saved = h('span', { class: 'saved muted small' }, '저장됨');
  const head = h('header', { class: 'top' },
    h('button', { class: 'icon-btn', title: '내 프로젝트', onclick: async () => { await saveNow(); location.hash = ''; } }, '⌂'),
    h('div', { class: 'logo sm' }, h('span', { class: 'logo-mark' }, '▶')),
    name, saved, h('div', { class: 'grow' }), undoB, redoB,
    h('button', { class: 'btn primary', onclick: openExport }, '⬇ 내보내기'));

  const rail = h('nav', { class: 'rail' });
  const lib = h('div', { class: 'lib' });
  const stage = h('div', { class: 'stage' });
  const timeLbl = h('span', { class: 'tc' }, '0:00.0 / 0:00.0');
  const playB = h('button', { class: 'play-btn', title: '재생 (Space)', onclick: toggle }, '▶');
  const vol = h('input', { type: 'range', min: 0, max: 100, value: 100, class: 'vol', title: '미리보기 볼륨', oninput: e => setMasterVolume(e.target.value / 100) });
  const transport = h('div', { class: 'transport' },
    h('button', { class: 'icon-btn', title: '처음으로', onclick: () => seek(0) }, '⏮'),
    h('button', { class: 'icon-btn', title: '5초 뒤로', onclick: () => seek(S.time - 5) }, '↺5'),
    playB,
    h('button', { class: 'icon-btn', title: '5초 앞으로', onclick: () => seek(S.time + 5) }, '5↻'),
    h('button', { class: 'icon-btn', title: '끝으로', onclick: () => seek(projDur()) }, '⏭'),
    timeLbl, h('div', { class: 'grow' }), h('span', { class: 'muted small vol-l' }, '🔊'), vol,
    h('button', { class: 'icon-btn', title: '전체 화면', onclick: () => { const e = stage.parentNode; (document.fullscreenElement ? document.exitFullscreen() : e.requestFullscreen?.())?.catch?.(() => {}); } }, '⛶'));
  const center = h('section', { class: 'center' }, stage, transport);
  const inspBody = h('div', { class: 'insp-body' });
  const insp = h('aside', { class: 'insp' }, h('button', { class: 'sheet-close', onclick: () => closeSheet() }, '✕ 닫기'), inspBody);
  const tl = h('section', { class: 'timeline' });
  // 모바일 아래 탭
  const sheetClose = h('button', { class: 'sheet-close', onclick: () => closeSheet() }, '✕ 닫기');
  const mnav = h('nav', { class: 'mnav' },
    ...LIB_TABS.map(([id, ic, label]) => h('button', { 'data-tab': id, onclick: () => openSheet('lib', id) }, h('i', {}, ic), h('span', {}, label))),
    h('button', { 'data-tab': 'edit', onclick: () => openSheet('insp') }, h('i', {}, '⚙️'), h('span', {}, '편집')));
  const drop = h('div', { class: 'dropzone' }, h('div', {}, '📥', h('p', {}, '여기에 놓아서 가져오기')));

  app.append(h('div', { class: 'editor' }, head, h('div', { class: 'side' }, rail, lib, sheetClose), center, insp, tl, mnav, drop));
  initLibrary(rail, lib);
  initPreview(stage);
  initInspector(inspBody);
  initTimeline(tl);

  setThumbProvider(() => {
    const P = S.project, c = document.createElement('canvas');
    c.width = 320; c.height = Math.round(320 * P.h / P.w);
    if (c.height > 320) { c.height = 320; c.width = Math.round(320 * P.w / P.h); }
    renderFrame(c.getContext('2d'), c.width, c.height, S.time > 0 ? S.time : Math.min(1, projDur() / 2));
    return c.toDataURL('image/jpeg', 0.6);
  });

  const upd = () => { timeLbl.textContent = `${fmtTime(S.time)} / ${fmtTime(projDur())}`; };
  on('time', upd); on('change', upd);
  on('change', requestDraw); on('livechange', requestDraw);
  on('play', () => { playB.textContent = '❚❚'; playB.classList.add('on'); });
  on('pause', () => { playB.textContent = '▶'; playB.classList.remove('on'); });
  const hist = () => { undoB.disabled = !canUndo(); redoB.disabled = !canRedo(); };
  on('change', hist); on('history', hist);
  on('change', () => (saved.textContent = '저장 중…'));
  on('saved', () => (saved.textContent = '저장됨 ✓'));
  on('select', () => { if (S.sel && innerWidth <= 860 && document.body.dataset.sheet === 'insp') openSheet('insp'); });
  upd(); hist();

  // 파일 끌어다 놓기
  let dragDepth = 0;
  app.ondragenter = e => { if ([...e.dataTransfer.types].includes('Files')) { dragDepth++; drop.classList.add('on'); } };
  app.ondragleave = () => { if (--dragDepth <= 0) { dragDepth = 0; drop.classList.remove('on'); } };
  app.ondragover = e => { if ([...e.dataTransfer.types].includes('Files')) e.preventDefault(); };
  app.ondrop = async e => {
    dragDepth = 0; drop.classList.remove('on');
    if (!e.dataTransfer.files.length) return;
    e.preventDefault();
    const ms = await importFiles(e.dataTransfer.files);
    showTab('media');
    for (const m of ms) addMediaClip(m);
  };
}

function openSheet(kind, tab) {
  document.body.dataset.sheet = kind;
  if (kind === 'lib') showTab(tab);
  document.querySelectorAll('.mnav button').forEach(b => b.classList.toggle('on', kind === 'lib' ? b.dataset.tab === tab : b.dataset.tab === 'edit'));
}
function closeSheet() { delete document.body.dataset.sheet; document.querySelectorAll('.mnav button').forEach(b => b.classList.remove('on')); }

// ---------- 단축키 ----------
addEventListener('keydown', e => {
  if (!S.project || S.exporting) return;
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable) {
    if (e.key === 'Escape') document.activeElement.blur();
    return;
  }
  const mod = e.ctrlKey || e.metaKey;
  const k = e.key.toLowerCase();
  if (k === ' ') { e.preventDefault(); toggle(); }
  else if (mod && k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
  else if (mod && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); redo(); }
  else if (mod && k === 'c') copySel();
  else if (mod && k === 'v') paste();
  else if (mod && k === 'd') { e.preventDefault(); duplicateSel(); }
  else if (mod && k === 's') { e.preventDefault(); saveNow(); toast('저장했어요'); }
  else if (k === 's' && !mod) splitSel();
  else if (k === 'delete' || k === 'backspace') { e.preventDefault(); deleteSel(e.shiftKey); }
  else if (k === 'arrowleft') { e.preventDefault(); e.shiftKey ? seek(S.time - 1) : stepFrame(-1); }
  else if (k === 'arrowright') { e.preventDefault(); e.shiftKey ? seek(S.time + 1) : stepFrame(1); }
  else if (k === 'home') seek(0);
  else if (k === 'end') seek(projDur());
  else if (k === 'escape') { select(null); requestDraw(); }
  else if (k === '+' || k === '=') { S.zoom = Math.min(400, S.zoom * 1.3); renderTimeline(); }
  else if (k === '-') { S.zoom = Math.max(5, S.zoom / 1.3); renderTimeline(); }
});

// ---------- 라우팅 ----------
function route() {
  const m = location.hash.match(/^#\/edit\/(.+)$/);
  if (m) openProject(m[1]); else showHome();
}
addEventListener('hashchange', () => { if (S.project) saveNow(); route(); });
addEventListener('beforeunload', () => { if (S.project) saveNow(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && S.project) saveNow(); });
navigator.storage?.persist?.().catch(() => {});
route();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
