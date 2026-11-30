// 졸업 영상 마법사: 사진과 몇 가지 정보만 넣으면 제목·사진 슬라이드쇼·편지 카드·엔딩·음악까지 영상 전체를 자동으로 만들어 줌
import { S, newProject, makeClip, defText, saveNow, RATIOS } from './store.js';
import { addBlob } from './media.js';
import { api, loggedIn, openAuth } from './cloud.js';
import { PALETTES } from './catalog_tpl.js';
import { BGM2, makeBgm2 } from './sounds2.js';
import { h, toast, fmtTime, uid } from './ui.js';
import { icon, logo } from './icons.js';
import { ensureFont } from './inspector.js';

const now = new Date();
export const W = {
  step: 0, school: '', grade: '', year: now.getMonth() >= 2 ? now.getFullYear() + 1 : now.getFullYear(),
  ratio: '16:9', pal: 0, items: [], tone: '따뜻하게',
  title: '졸업을 축하합니다', subtitle: '',
  teacher: '선생님, 그동안 가르쳐 주셔서 감사합니다. 선생님 덕분에 즐겁게 많이 배웠어요.',
  friends: '친구들아, 함께해서 행복했어. 앞으로도 우리 계속 응원하자!',
  ending: '졸업을 진심으로 축하합니다', useTeacher: true, useFriends: true,
  music: 'gradmarch', per: 4, trans: 'soft', kb: true, openExport: true, busy: false,
};
const STEPS = ['학교 정보', '사진 넣기', '문구', '음악·분위기', '만들기'];
const MUSIC = ['gradmarch', 'gradpiano', 'gradalbum', 'hero', 'piano', 'musicbox', 'acoustic', 'waltz'].map(id => BGM2.find(b => b.id === id)).filter(Boolean);

export const totalDur = () => 5 + W.items.reduce((a, it) => a + durOf(it), 0) + (W.useTeacher ? 6 : 0) + (W.useFriends ? 6 : 0) + 6;
const durOf = it => (it.type === 'video' ? Math.max(2, Math.min(it.duration || 6, 10)) : W.per);

// ---------- 화면 ----------
export function showWizard(app) {
  app.innerHTML = '';
  document.body.classList.remove('editing');
  const root = h('div', { class: 'wz' });
  app.append(root);

  function draw() {
    root.innerHTML = '';
    const stepper = h('div', { class: 'wz-steps' }, STEPS.map((t, i) => h('button', { class: 'wz-step' + (i === W.step ? ' on' : '') + (i < W.step ? ' done' : ''), disabled: W.busy, onclick: () => { if (i <= W.step || ok(W.step)) { W.step = i; draw(); } } }, h('b', {}, i + 1), h('span', {}, t))));
    root.append(
      h('header', { class: 'wz-head' }, h('a', { href: '#', class: 'brand-link' }, logo(true)), h('span', { class: 'wz-title' }, icon('graduation', 20), '졸업 영상 만들기'), h('a', { class: 'btn', href: '#' }, '처음으로')),
      stepper, h('main', { class: 'wz-body' }, [stepSchool, stepPhotos, stepText, stepMusic, stepMake][W.step]()),
      h('footer', { class: 'wz-foot' },
        h('button', { class: 'btn', disabled: W.step === 0 || W.busy, onclick: () => { W.step--; draw(); } }, '이전'),
        W.step < 4 ? h('button', { class: 'btn primary big-btn', disabled: W.busy, onclick: () => { if (!ok(W.step, true)) return; W.step++; draw(); scrollTo(0, 0); } }, '다음') : null));
  }
  const ok = (step, say) => {
    if (step === 1 && !W.items.length) { if (say) toast('사진을 한 장 이상 넣어 주세요.'); return false; }
    return true;
  };
  const field = (label, el, hint) => h('label', { class: 'wz-field' }, h('span', { class: 'wz-lbl' }, label), el, hint ? h('small', { class: 'muted' }, hint) : null);
  const inp = (key, ph, cls = '') => h('input', { class: 'inp ' + cls, value: W[key] ?? '', placeholder: ph, oninput: e => { W[key] = e.target.value; } });
  const area = (key, rows = 3) => h('textarea', { class: 'inp ta', rows, value: W[key], oninput: e => { W[key] = e.target.value; } });
  const chipSet = (opts, cur, pick) => h('div', { class: 'chips' }, opts.map(([v, t]) => h('button', { class: 'chip' + (cur === v ? ' on' : ''), onclick: () => { pick(v); draw(); } }, t)));

  // 1단계
  function stepSchool() {
    return h('div', { class: 'wz-card' },
      h('h2', {}, '우리 학교를 알려 주세요'), h('p', { class: 'muted' }, '영상 제목 화면과 마지막 화면에 들어가요. 모르면 비워 둬도 돼요.'),
      field('학교 이름 (유치원·초·중·고·대학 모두 가능)', inp('school', '예: 햇살초등학교, 한빛중학교, 푸른고등학교')), field('학년·반 (선택, 비워 둬도 돼요)', inp('grade', '예: 6학년 3반')),
      field('졸업 연도', h('input', { class: 'inp', type: 'number', value: W.year, oninput: e => { W.year = +e.target.value; } })),
      field('화면 모양', chipSet([['16:9', '가로 (TV·유튜브)'], ['9:16', '세로 (휴대폰·단톡방)'], ['1:1', '정사각 (인스타)']], W.ratio, v => (W.ratio = v))),
      h('div', { class: 'wz-field' }, h('span', { class: 'wz-lbl' }, '색 분위기'), h('div', { class: 'pal-row big' }, PALETTES.map((p, i) => h('button', { class: 'pal-dot' + (W.pal === i ? ' on' : ''), title: p.n, style: { background: `linear-gradient(135deg, ${p.bg1}, ${p.bg2})`, borderColor: p.acc }, onclick: () => { W.pal = i; draw(); } })))));
  }

  // 2단계
  function stepPhotos() {
    const file = h('input', { type: 'file', multiple: true, accept: 'image/*,video/*', style: { display: 'none' }, onchange: async e => { await addFiles(e.target.files); e.target.value = ''; draw(); } });
    const drop = h('div', { class: 'wz-drop', onclick: () => file.click(), ondragover: e => e.preventDefault(), ondrop: async e => { e.preventDefault(); await addFiles(e.dataTransfer.files); draw(); } }, icon('upload', 30), h('b', {}, '사진·영상 고르기'), h('small', {}, '여러 장을 한꺼번에 골라도 돼요 (30~60장이 보기 좋아요)'));
    const list = h('div', { class: 'wz-photos' });
    W.items.forEach((it, i) => {
      const cap = h('input', { class: 'inp sm', value: it.caption, placeholder: '이름이나 한마디 (선택)', oninput: e => { it.caption = e.target.value; } });
      list.append(h('div', { class: 'wz-photo' }, it.type === 'video' ? h('video', { src: it.url, muted: true, preload: 'metadata' }) : h('img', { src: it.url, alt: '' }), h('span', { class: 'wz-no' }, i + 1), cap,
        h('div', { class: 'wz-ph-act' },
          h('button', { class: 'mini', title: '앞으로', disabled: i === 0, onclick: () => { [W.items[i - 1], W.items[i]] = [W.items[i], W.items[i - 1]]; draw(); } }, icon('chevron', 14)),
          h('button', { class: 'mini', title: '뒤로', disabled: i === W.items.length - 1, onclick: () => { [W.items[i + 1], W.items[i]] = [W.items[i], W.items[i + 1]]; draw(); } }, icon('chevron', 14)),
          h('button', { class: 'mini', title: '빼기', onclick: () => { URL.revokeObjectURL(it.url); W.items.splice(i, 1); draw(); } }, icon('close', 14)))));
    });
    return h('div', { class: 'wz-card' }, h('h2', {}, '영상에 넣을 사진을 골라 주세요'), h('p', { class: 'muted' }, '사진은 이 기기 안에서만 쓰이고 서버로 올라가지 않아요. 순서대로 영상에 나와요.'), file, drop,
      W.items.length ? h('div', { class: 'wz-bar' }, h('b', {}, `${W.items.length}장`), h('span', { class: 'grow' }), h('button', { class: 'btn sm', onclick: () => { W.items.sort((a, b) => a.time - b.time); draw(); } }, '촬영 시간순으로'), h('button', { class: 'btn sm', onclick: () => { W.items.sort((a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true })); draw(); } }, '파일 이름순으로'), h('button', { class: 'btn sm', onclick: () => { W.items.forEach(x => URL.revokeObjectURL(x.url)); W.items = []; draw(); } }, '모두 지우기')) : null, list);
  }
  async function addFiles(files) {
    for (const f of files) {
      const type = f.type.startsWith('video/') ? 'video' : f.type.startsWith('image/') ? 'image' : null;
      if (!type) continue;
      const it = { id: uid(), file: f, type, name: f.name, time: f.lastModified || 0, caption: '', url: URL.createObjectURL(f), duration: 0 };
      W.items.push(it);
      if (type === 'video') { const v = document.createElement('video'); v.preload = 'metadata'; v.src = it.url; v.onloadedmetadata = () => { it.duration = v.duration || 6; }; }
    }
  }

  // 3단계
  function stepText() {
    const status = h('p', { class: 'muted small' });
    const ai = h('button', { class: 'btn primary big-btn', disabled: W.busy, onclick: async () => {
      if (!loggedIn()) { toast('AI 문구는 로그인하면 쓸 수 있어요 (가입 무료).'); openAuth('login'); return; }
      ai.disabled = true; status.textContent = 'AI가 문구를 쓰는 중이에요… (10~20초)';
      try {
        const r = await api('/api/ai/graduation', { method: 'POST', body: { school: W.school, grade: W.grade, tone: W.tone, count: W.items.length } });
        W.title = r.title; W.subtitle = r.subtitle || ''; W.teacher = r.teacher; W.friends = r.friends; W.ending = r.ending;
        W.items.forEach((it, i) => { if (!it.caption.trim() && r.captions[i]) it.caption = r.captions[i]; });
        toast('AI가 문구를 써 줬어요. 마음대로 고쳐도 돼요.'); draw();
      } catch (e) { status.textContent = e.message || 'AI 문구를 만들지 못했어요.'; ai.disabled = false; }
    } }, icon('wave', 18), 'AI가 문구 써 주기');
    return h('div', { class: 'wz-card' }, h('h2', {}, '영상에 들어갈 글'), h('p', { class: 'muted' }, '직접 쓰거나, AI에게 맡길 수 있어요. 아이 이름은 AI에게 보내지 않아요.'),
      h('div', { class: 'wz-ai' }, h('div', {}, h('b', {}, 'AI가 대신 써 줄까요?'), h('p', { class: 'muted small' }, '제목, 선생님 편지, 친구들에게 한마디, 사진 설명 문구를 한 번에 써 줘요.')),
        chipSet([['따뜻하게', '따뜻하게'], ['감동적으로', '감동적으로'], ['웃기게', '재미있게'], ['깔끔하게', '깔끔하게']], W.tone, v => (W.tone = v)), ai, status),
      field('영상 제목', inp('title', '졸업을 축하합니다')), field('부제목', inp('subtitle', W.school ? `${W.school} ${W.grade}` : '예: 한빛중학교 3학년 2반')),
      h('label', { class: 'row chk' }, h('input', { type: 'checkbox', checked: W.useTeacher, onchange: e => { W.useTeacher = e.target.checked; } }), h('span', {}, '선생님께 드리는 글 카드 넣기')), field('선생님께', area('teacher')),
      h('label', { class: 'row chk' }, h('input', { type: 'checkbox', checked: W.useFriends, onchange: e => { W.useFriends = e.target.checked; } }), h('span', {}, '친구들에게 한마디 카드 넣기')), field('친구들에게', area('friends', 2)),
      field('마지막 문구', inp('ending', '졸업을 진심으로 축하합니다')),
      h('p', { class: 'muted small' }, '사진 아래에 나오는 이름·한마디는 2단계 사진 목록에서 사진마다 적을 수 있어요.'));
  }

  // 4단계
  function stepMusic() {
    let prev = null;
    const rows = MUSIC.map(b => {
      const pb = h('button', { class: 'icon-btn sm', title: '미리 듣기', onclick: async e => {
        e.stopPropagation(); if (prev) { prev.pause(); prev = null; }
        pb.disabled = true; try { const blob = await makeBgm2(b, 12); prev = new Audio(URL.createObjectURL(blob)); prev.play(); } finally { pb.disabled = false; }
      } }, icon('play', 16));
      return h('div', { class: 'audio-row' + (W.music === b.id ? ' sel' : ''), onclick: () => { W.music = b.id; draw(); } }, pb, h('div', { class: 'ar-txt' }, h('b', {}, b.name), h('small', {}, b.desc)), W.music === b.id ? icon('check', 18) : null);
    });
    return h('div', { class: 'wz-card' }, h('h2', {}, '음악과 분위기'), h('p', { class: 'muted' }, '직접 만든 음악이라 저작권 걱정 없이 어디에 올려도 돼요.'),
      h('div', { class: 'audio-list' }, rows),
      field('사진 한 장당 시간', chipSet([[3, '3초'], [4, '4초'], [5, '5초'], [6, '6초']], W.per, v => (W.per = v))),
      field('사진이 바뀔 때', chipSet([['soft', '부드럽게'], ['slide', '슬라이드'], ['dynamic', '다양하게']], W.trans, v => (W.trans = v))),
      h('label', { class: 'row chk' }, h('input', { type: 'checkbox', checked: W.kb, onchange: e => { W.kb = e.target.checked; } }), h('span', {}, '사진이 천천히 움직이게 (확대·이동)')));
  }

  // 5단계
  function stepMake() {
    const bar = h('div', { class: 'pbar-fill' }), label = h('p', { class: 'muted' }, '');
    const go = h('button', { class: 'btn primary big-btn wz-go', disabled: W.busy, onclick: async () => {
      W.busy = true; go.disabled = true; prog.style.display = '';
      try { const id = await build((t, p) => { label.textContent = t; bar.style.width = Math.round(p * 100) + '%'; }); if (W.openExport) sessionStorage.setItem('cfExport', '1'); location.hash = '#/edit/' + id; }
      catch (e) { console.warn(e); toast(e.message || '영상을 만들지 못했어요.', 5000); W.busy = false; go.disabled = false; }
    } }, icon('graduation', 20), '졸업 영상 만들기');
    const prog = h('div', { style: { display: 'none' } }, h('div', { class: 'pbar' }, bar), label);
    return h('div', { class: 'wz-card' }, h('h2', {}, '이제 만들어요'),
      h('div', { class: 'wz-sum' }, h('div', {}, '학교', h('b', {}, W.school || '(입력 안 함)')), h('div', {}, '사진·영상', h('b', {}, `${W.items.length}개`)), h('div', {}, '예상 길이', h('b', {}, fmtTime(totalDur(), false))), h('div', {}, '화면', h('b', {}, RATIOS[W.ratio].label)), h('div', {}, '음악', h('b', {}, BGM2.find(b => b.id === W.music)?.name || ''))),
      h('label', { class: 'row chk' }, h('input', { type: 'checkbox', checked: W.openExport, onchange: e => { W.openExport = e.target.checked; } }), h('span', {}, '다 만들면 바로 영상 파일로 저장하는 창 열기')),
      go, prog, h('p', { class: 'muted small' }, '만든 뒤에도 편집기에서 글자·사진·순서·음악을 마음대로 고칠 수 있어요. 사진이 많으면 1~2분 걸려요.'));
  }
  draw();
}

// ---------- 영상 만들기 ----------
const wrap = (t, n) => { const out = []; let line = ''; for (const w of String(t).split(/\s+/)) { if ((line + ' ' + w).trim().length > n && line) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); } if (line) out.push(line); return out.join('\n'); };
const TRANS = { soft: ['fade'], slide: ['pushL', 'pushR'], dynamic: ['fade', 'zoomIn', 'pushL', 'circle', 'wipeL', 'flipH', 'spinZoom', 'blindsH', 'pushU'] };
const KB = ['zoomIn', 'panL', 'zoomOut', 'panR', 'zoomPanL', 'zoomPanR'];

export async function build(progress = () => {}) {
  const pal = PALETTES[W.pal], portrait = RATIOS[W.ratio].h > RATIOS[W.ratio].w, wr = portrait ? 0.55 : 1;
  const P = newProject(W.ratio);
  P.name = `${W.school || '우리 학교'} ${W.grade} 졸업 영상`.trim();
  S.project = P; S.media.clear(); S.time = 0;
  await Promise.all(['Black Han Sans', 'Do Hyeon', 'Jua', 'Gowun Batang'].map(f => ensureFont(f)));

  // 트랙 구성: 맨 위 자막, 꾸밈 4층, 사진(메인), 사진 배경 채움, 음악
  const tMain = P.tracks.find(t => t.main), tAudio = P.tracks.find(t => t.kind === 'audio');
  const tFill = { id: uid(), kind: 'visual', name: '배경' };
  const layers = [1, 2, 3, 4].map(i => ({ id: uid(), kind: 'visual', name: '꾸밈 ' + i }));
  const tCap = { id: uid(), kind: 'visual', name: '사진 설명' };
  P.tracks = [tCap, ...layers.slice().reverse(), tMain, tFill, tAudio];
  P.clips = [];
  const put = (c, tr) => { c.track = tr.id; P.clips.push(c); return c; };
  const txt = (content, o = {}, c = {}) => put(makeClip('text', { text: { ...defText(), content, ...o }, ...c }), c.__layer || layers[0]);

  // 영상·사진 가져오기 (이 기기 저장소에 보관)
  const media = [];
  for (let i = 0; i < W.items.length; i++) {
    const it = W.items[i];
    progress(`사진 불러오는 중… (${i + 1}/${W.items.length})`, 0.05 + 0.5 * (i / W.items.length));
    const m = await addBlob(it.file, it.name, it.type);
    if (!m) continue;
    media.push({ m, it });
  }

  let t = 0;
  // 섹션 만들기 도우미: 꾸밈 층(layer)에 차례로 올림
  const bg = (c1, c2, start, dur, angle = 35) => put(makeClip('color', { start, dur, bg: { type: 'linear', c1, c2, angle, animate: false } }), tFill);
  const deco = (li, kind, extra) => put(makeClip(kind, extra), layers[li]);
  const T = (li, content, o, c) => put(makeClip('text', { text: { ...defText(), content, ...o }, ...c }), layers[li]);
  const sz = n => Math.round(n * (portrait ? 0.78 : 1));

  // 1) 제목 화면
  progress('제목 화면 만드는 중…', 0.6);
  bg(pal.bg1, pal.bg2, 0, 5);
  deco(0, 'overlay', { start: 0, dur: 5, ov: { id: 'confetti', color: null, amount: 0.9, speed: 1, seed: 0 }, name: '색종이' });
  deco(1, 'icon', { start: 0, dur: 5, icon: { id: 'fluent-emoji:graduation-cap', color: null, size: portrait ? 300 : 250 }, y: portrait ? 0.28 : 0.27, animIn: 'pop', loop: 'swing', name: '학사모' });
  T(2, wrap(W.title || '졸업을 축하합니다', portrait ? 8 : 16), { size: sz(120), font: 'Black Han Sans', bold: false, color: pal.fg, stroke: 8, strokeColor: pal.dark, lineH: 1.2 }, { start: 0, dur: 5, y: 0.52, animIn: 'riseFade' });
  const sub = (W.subtitle || [W.school, W.grade].filter(Boolean).join(' ')).trim();
  if (sub) T(3, wrap(sub, portrait ? 12 : 26), { size: sz(56), color: pal.acc2, bold: false, font: 'Jua' }, { start: 0.6, dur: 4.4, y: portrait ? 0.68 : 0.7, animIn: 'fade' });
  t = 5;

  // 2) 사진 슬라이드쇼
  const tr = TRANS[W.trans] || TRANS.soft;
  let k = 0;
  const targetAr = RATIOS[W.ratio].w / RATIOS[W.ratio].h;
  for (const { m, it } of media) {
    progress(`영상 이어 붙이는 중… (${k + 1}/${media.length})`, 0.65 + 0.2 * (k / media.length));
    const dur = durOf(it) , ar = m.w / m.h, near = Math.abs(ar - targetAr) / targetAr < 0.12;
    const trans = k === 0 ? { type: 'fade', dur: 0.6 } : { type: tr[(k - 1) % tr.length], dur: 0.8 };
    const common = { mediaId: m.id, name: it.name, start: t, dur };
    if (m.type === 'image' && !near) {
      // 사진 비율이 화면과 다르면: 뒤에 흐릿하게 채운 같은 사진을 깔아서 검은 띠가 없게
      put(makeClip('image', { ...common, fit: 'cover', filter: { ...makeClip('image').filter, brightness: 70, blur: 28 }, trans: { type: 'fade', dur: 0.8 } }), tFill);
    }
    put(makeClip(m.type === 'video' ? 'video' : 'image', { ...common, fit: near || m.type === 'video' ? 'cover' : 'contain', kb: W.kb && m.type === 'image' ? KB[k % KB.length] : 'none', trans, volume: m.type === 'video' ? 0 : 1 }), tMain);
    if (it.caption.trim()) put(makeClip('text', { start: t + 0.5, dur: Math.max(1, dur - 0.9), y: portrait ? 0.86 : 0.88, animIn: 'riseFade', animOut: 'fade', name: '사진 설명',
      text: { ...defText(), content: wrap(it.caption.trim(), portrait ? 12 : 24), size: sz(58), font: 'Jua', bold: false, color: pal.dark, bg: true, bgColor: '#ffffff', bgAlpha: 0.93, bgPad: 22, bgRadius: 36 } }), tCap);
    t += dur; k++;
  }

  // 3) 편지 카드들
  const card = (iconId, head, body, c1, c2, dur = 6) => {
    bg(c1, c2, t, dur, 120);
    deco(0, 'icon', { start: t, dur, icon: { id: iconId, color: null, size: 190 }, y: portrait ? 0.2 : 0.2, animIn: 'pop', loop: 'heart', name: head });
    T(1, head, { size: sz(100), font: 'Do Hyeon', bold: false, color: pal.fg, stroke: 6, strokeColor: pal.dark }, { start: t, dur, y: portrait ? 0.32 : 0.36, animIn: 'riseFade' });
    T(2, wrap(body, portrait ? 13 : 24), { size: sz(56), font: 'Gowun Batang', bold: false, color: pal.fg, lineH: 1.65 }, { start: t + 0.8, dur: dur - 0.8, y: portrait ? 0.58 : 0.64, animIn: 'fade', animInDur: 1 });
    t += dur;
  };
  if (W.useTeacher && W.teacher.trim()) { progress('선생님 편지 카드…', 0.88); card('fluent-emoji:red-heart', '선생님께', W.teacher.trim(), pal.bg2, pal.bg1); }
  if (W.useFriends && W.friends.trim()) { progress('친구들에게 카드…', 0.9); card('fluent-emoji:party-popper', '친구들에게', W.friends.trim(), pal.bg1, pal.bg2); }

  // 4) 엔딩
  bg(pal.bg1, pal.bg2, t, 6);
  deco(0, 'overlay', { start: t, dur: 6, ov: { id: 'sparkle', color: null, amount: 1, speed: 1, seed: 0 }, name: '반짝임' });
  T(1, wrap(W.ending || '졸업을 진심으로 축하합니다', portrait ? 8 : 14), { size: sz(110), font: 'Black Han Sans', bold: false, color: pal.fg, stroke: 8, strokeColor: pal.dark, lineH: 1.25 }, { start: t, dur: 6, y: 0.45, animIn: 'riseFade', animOut: 'fade', animOutDur: 1.2 });
  T(2, [W.school, W.grade, W.year ? W.year + '년' : ''].filter(Boolean).join(' · '), { size: sz(50), color: pal.acc2, bold: false, font: 'Jua' }, { start: t + 0.8, dur: 5.2, y: 0.68, animIn: 'fade', animOut: 'fade', animOutDur: 1.2 });
  t += 6;
  const total = t;

  // 5) 배경 음악 (120초짜리를 만들어 영상 길이만큼 이어 붙임)
  progress('배경 음악 만드는 중…', 0.92);
  const b = BGM2.find(x => x.id === W.music) || MUSIC[0];
  const seg = Math.min(120, Math.ceil(total) + 2);
  const blob = await makeBgm2(b, seg);
  const am = await addBlob(blob, b.name, 'audio', { kind: 'bgm', duration: seg });
  if (am) for (let s0 = 0, n = 0; s0 < total; s0 += seg, n++) {
    const dur = Math.min(seg, total - s0), lastOne = s0 + seg >= total;
    put(makeClip('audio', { mediaId: am.id, name: b.name, start: s0, dur, in: 0, volume: 0.55, fadeIn: n === 0 ? 1 : 0, fadeOut: lastOne ? 3 : 0 }), tAudio);
  }

  // 빈 꾸밈 층은 정리
  P.tracks = P.tracks.filter(tr0 => tr0.main || tr0.kind === 'audio' || P.clips.some(c => c.track === tr0.id));
  progress('저장하는 중…', 0.98);
  await saveNow();
  return P.id;
}
