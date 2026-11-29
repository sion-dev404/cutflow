// 자막: 자동 자막(음성 인식) · SRT/VTT 가져오기·내보내기 · 자막 목록 편집 · 스타일
import { S, on, emit, commit, projDur, makeClip, defText, addTrack, select, clipById } from './store.js';
import { seek } from './engine.js';
import { api, loggedIn, openAuth } from './cloud.js';
import { renderMix } from './mixdown.js';
import { h, toast, download, fmtTime, confirmBox } from './ui.js';
import { icon } from './icons.js';
import { parseSubtitles, subtitlesToSrt, subtitlesToVtt } from './subtitles.js';
import { ensureFont } from './inspector.js';

export const CAPTION_STYLES = [
  { id: 'basic', name: '기본 하단', t: { size: 56, bold: true, stroke: 6, strokeColor: '#000000', color: '#ffffff' }, y: 0.86 },
  { id: 'broadcast', name: '방송 자막', t: { size: 52, bold: true, bg: true, bgColor: '#000000', bgAlpha: 0.65, bgPad: 16, bgRadius: 8, color: '#ffffff' }, y: 0.88 },
  { id: 'variety', name: '노랑 예능', t: { size: 70, font: 'Black Han Sans', bold: false, color: '#ffe14d', stroke: 10, strokeColor: '#2b1a00' }, y: 0.84, animIn: 'pop', animInDur: 0.2 },
  { id: 'youtube', name: '유튜브', t: { size: 62, font: 'Jua', bold: false, color: '#ffffff', stroke: 8, strokeColor: '#000000', shadow: 8 }, y: 0.85 },
  { id: 'cinema', name: '시네마', t: { size: 50, font: 'Nanum Myeongjo', bold: false, color: '#f4efe6', shadow: 14, shadowColor: '#000000' }, y: 0.91 },
  { id: 'white', name: '흰 박스', t: { size: 50, bold: true, color: '#1d1c24', bg: true, bgColor: '#ffffff', bgAlpha: 0.95, bgPad: 16, bgRadius: 10 }, y: 0.88 },
  { id: 'neon', name: '네온', t: { size: 58, font: 'Do Hyeon', bold: false, color: '#7cf3ff', shadow: 30, shadowColor: '#00b3ff' }, y: 0.86 },
  { id: 'hand', name: '손글씨', t: { size: 72, font: 'Nanum Pen Script', bold: false, color: '#fff27a', stroke: 5, strokeColor: '#3b2f00' }, y: 0.86 },
  { id: 'purple', name: '보라 박스', t: { size: 50, bold: true, color: '#ffffff', bg: true, bgColor: '#5b3fe4', bgAlpha: 1, bgPad: 16, bgRadius: 40 }, y: 0.88 },
  { id: 'cute', name: '귀여운', t: { size: 64, font: 'Cute Font', bold: false, color: '#ff7aa8', stroke: 8, strokeColor: '#ffffff' }, y: 0.85 },
  { id: 'top', name: '윗자막', t: { size: 52, bold: true, stroke: 6, strokeColor: '#000000', color: '#ffffff' }, y: 0.12 },
  { id: 'shorts', name: '쇼츠 큰 자막', t: { size: 96, font: 'Black Han Sans', bold: false, color: '#ffffff', stroke: 14, strokeColor: '#000000' }, y: 0.72, animIn: 'pop', animInDur: 0.15 },
];
const LANGS = [['', '자동 감지'], ['ko', '한국어'], ['en', 'English'], ['ja', '日本語'], ['zh', '中文'], ['es', 'Español'], ['fr', 'Français'], ['de', 'Deutsch'], ['vi', 'Tiếng Việt'], ['th', 'ไทย'], ['id', 'Indonesia'], ['ru', 'Русский']];

// ---------- 자막 데이터 ----------
export const captionClips = () => (S.project?.clips || []).filter(c => c.cap).sort((a, b) => a.start - b.start);
export const captionItems = () => captionClips().map(c => ({ start: c.start, end: c.start + c.dur, text: c.text?.content || '' })).filter(x => x.text.trim());

function capTrack() {
  const P = S.project;
  let t = P.tracks.find(x => x.cap);
  if (!t) { t = addTrack('visual', 'top'); t.cap = true; t.name = '자막'; }
  return t;
}
function styleOf(id) { return CAPTION_STYLES.find(s => s.id === id) || CAPTION_STYLES[0]; }
function applyStyle(c, st) {
  const font = st.t.font || 'Noto Sans KR';
  ensureFont(font);
  c.text = { ...defText(), content: c.text?.content || '', ...st.t, font, bold: st.t.bold ?? false };
  c.y = st.y; c.x = 0.5;
  c.animIn = st.animIn || 'fade'; c.animInDur = st.animInDur || 0.12; c.animOut = 'none';
}

export function addCaptions(items, styleId = S.project.capStyle || 'basic', { replace = false } = {}) {
  const P = S.project;
  if (replace) P.clips = P.clips.filter(c => !c.cap);
  const tr = capTrack();
  const st = styleOf(styleId); P.capStyle = styleId;
  const sorted = items.filter(x => x.text?.trim()).map(x => ({ ...x })).sort((a, b) => a.start - b.start);
  for (let i = 0; i < sorted.length; i++) {
    const x = sorted[i], nx = sorted[i + 1];
    if (nx && x.end > nx.start) x.end = Math.max(x.start + 0.2, nx.start);
    if (x.end - x.start < 0.2) x.end = x.start + 0.2;
    const c = makeClip('text', { start: x.start, dur: x.end - x.start, cap: true, name: '자막' });
    c.track = tr.id; c.text = { ...defText(), content: x.text.trim() };
    applyStyle(c, st);
    P.clips.push(c);
  }
  commit();
  return sorted.length;
}
export function restyleCaptions(styleId) {
  const st = styleOf(styleId); S.project.capStyle = styleId;
  for (const c of captionClips()) applyStyle(c, st);
  commit();
}

// ---------- 자동 자막 ----------
function wavBase64(buf) {
  const ch0 = buf.getChannelData(0), n = ch0.length;
  const ab = new ArrayBuffer(44 + n * 2), v = new DataView(ab);
  const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, buf.sampleRate, true); v.setUint32(28, buf.sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) { const s = Math.max(-1, Math.min(1, ch0[i])); v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true); }
  const bytes = new Uint8Array(ab); let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function sliceBuffer(buf, from, to) {
  const sr = buf.sampleRate, a = Math.floor(from * sr), b = Math.min(buf.length, Math.floor(to * sr));
  const out = new AudioBuffer({ length: Math.max(1, b - a), numberOfChannels: 1, sampleRate: sr });
  out.getChannelData(0).set(buf.getChannelData(0).subarray(a, b));
  return out;
}
function peakOf(buf) { const d = buf.getChannelData(0); let m = 0; for (let i = 0; i < d.length; i += 40) m = Math.max(m, Math.abs(d[i])); return m; }

// 사람 목소리가 있을 만한 클립만 (배경 음악·효과음은 인식을 방해하므로 제외)
const speechClip = c => {
  const m = S.media.get(c.mediaId);
  if (!m) return false;
  if (m.kind === 'bgm' || m.kind === 'sfx') return false;
  if (c.kind === 'audio' && m.remote) return false;
  return true;
};

// 긴 문장은 단어 시각을 이용해 알맞은 길이로 쪼갬
function splitSegment(seg, maxChars) {
  const text = (seg.text || '').trim();
  if (!text) return [];
  if (text.length <= maxChars && seg.end - seg.start <= 7) return [{ start: seg.start, end: seg.end, text }];
  const words = (seg.words || []).filter(w => w.word != null);
  const out = []; let line = '', ls = null, le = null;
  const flush = () => { if (line.trim()) out.push({ start: ls, end: le, text: line.trim() }); line = ''; ls = null; };
  if (words.length) {
    for (const w of words) {
      const piece = w.word;
      if (ls == null) ls = w.start;
      if ((line + piece).trim().length > maxChars && line.trim()) { flush(); ls = w.start; }
      line += piece; le = w.end;
      if (/[.!?。！？]\s*$/.test(piece) && line.trim().length > maxChars * 0.5) flush();
    }
    flush();
    return out;
  }
  // 단어 정보가 없으면 글자 수 비율로 시간을 나눔
  const parts = text.split(/(?<=[.!?。！？,，])\s*/).filter(Boolean);
  const total = text.length; let t = seg.start;
  for (const p of parts) { const d = (seg.end - seg.start) * (p.length / total); out.push({ start: t, end: t + d, text: p.trim() }); t += d; }
  return out;
}

export async function transcribeProject({ lang = '', onProgress, isCancelled } = {}) {
  if (!loggedIn()) throw Object.assign(new Error('login'), { needLogin: true });
  const dur = projDur();
  if (dur <= 0) throw new Error('먼저 영상이나 음성을 타임라인에 넣어 주세요.');
  onProgress?.('음성을 모으는 중…', 0.02);
  const buf = await renderMix({ sampleRate: 16000, channels: 1, from: 0, to: dur, filter: speechClip, onStep: p => onProgress?.('음성을 모으는 중…', 0.02 + p * 0.1) });
  if (peakOf(buf) < 0.004) throw new Error('타임라인에서 사람 목소리를 찾지 못했어요. 영상의 소리가 켜져 있는지, 음소거된 트랙이 아닌지 확인해 주세요.');
  const CH = 180; // 3분씩 나눠서 보냄
  const n = Math.ceil(dur / CH), all = [];
  let language = lang;
  for (let i = 0; i < n; i++) {
    if (isCancelled?.()) throw Object.assign(new Error('cancel'), { cancelled: true });
    const from = i * CH, to = Math.min(dur, from + CH);
    const piece = sliceBuffer(buf, from, to);
    if (peakOf(piece) < 0.004) { onProgress?.('음성 분석 중…', 0.12 + 0.85 * ((i + 1) / n)); continue; }
    onProgress?.(`음성 분석 중… (${i + 1}/${n})`, 0.12 + 0.85 * (i / n));
    const r = await api('/api/transcribe', { method: 'POST', body: { audio: wavBase64(piece), language: language || undefined } });
    if (!language && r.language) language = r.language; // 첫 조각에서 감지한 언어를 이어서 사용
    for (const s of r.segments || []) all.push({ ...s, start: (+s.start || 0) + from, end: (+s.end || 0) + from, words: (s.words || []).map(w => ({ ...w, start: w.start + from, end: w.end + from })) });
    if (!r.segments?.length && r.text) all.push({ start: from, end: to, text: r.text });
  }
  onProgress?.('자막을 다듬는 중…', 0.98);
  const maxChars = /^(ko|ja|zh)/.test(language || 'ko') ? 20 : 42;
  const items = all.flatMap(s => splitSegment(s, maxChars)).filter(x => x.end > x.start);
  return { items, language };
}

// ---------- 가져오기 · 내보내기 ----------
export async function importSubtitleFile(file) {
  const text = await file.text();
  let items = parseSubtitles(text);
  if (!items.length && !/-->/.test(text)) {
    // 시간 정보가 없는 텍스트: 줄마다 3초씩
    items = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean).map((s, i) => ({ start: i * 3, end: i * 3 + 3, text: s }));
  }
  if (!items.length) throw new Error('자막을 읽지 못했어요. SRT·VTT 형식인지 확인해 주세요.');
  return items;
}
const baseName = () => (S.project.name || '자막').replace(/[\\/:*?"<>|]/g, '_');
export const saveSrt = () => download(new Blob(['﻿' + subtitlesToSrt(captionItems())], { type: 'application/x-subrip;charset=utf-8' }), `${baseName()}.srt`);
export const saveVtt = () => download(new Blob([subtitlesToVtt(captionItems())], { type: 'text/vtt;charset=utf-8' }), `${baseName()}.vtt`);
export const saveTxt = () => download(new Blob([captionItems().map(x => x.text).join('\n')], { type: 'text/plain;charset=utf-8' }), `${baseName()}.txt`);

// ---------- 왼쪽 "자막" 탭 ----------
let busy = null;
export function renderCaptionTab(panel, rerender) {
  const P = S.project;
  const clips = captionClips();
  const file = h('input', { type: 'file', accept: '.srt,.vtt,.txt,text/plain', style: { display: 'none' }, onchange: async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const items = await importSubtitleFile(f);
      if (clips.length && !(await confirmBox('자막 가져오기', `지금 있는 자막 ${clips.length}개를 지우고 새로 가져올까요?`, '바꾸기'))) return;
      const k = addCaptions(items, P.capStyle || 'basic', { replace: true }); toast(`자막 ${k}개를 가져왔어요`); rerender();
    } catch (er) { toast(er.message); }
  } });

  // 자동 자막
  const langSel = h('select', { class: 'sel' }, LANGS.map(([v, t]) => h('option', { value: v, selected: v === (P.capLang ?? '') }, t)));
  langSel.addEventListener('change', () => { P.capLang = langSel.value; });
  const bar = h('div', { class: 'pbar-fill' });
  const status = h('div', { class: 'muted small cap-status' });
  const prog = h('div', { class: 'pbar', style: { display: busy ? '' : 'none' } }, bar);
  const go = h('button', { class: 'btn primary big', disabled: !!busy, onclick: async () => {
    if (!loggedIn()) { toast('자동 자막은 로그인하면 쓸 수 있어요.'); openAuth('login'); return; }
    if (clips.length && !(await confirmBox('자동 자막', `지금 있는 자막 ${clips.length}개가 새로 만든 자막으로 바뀌어요. 계속할까요?`, '계속'))) return;
    let cancel = false; busy = { cancel: () => (cancel = true) };
    rerenderBusy();
    try {
      const { items, language } = await transcribeProject({ lang: langSel.value, onProgress: (t, p) => { status.textContent = t; bar.style.width = Math.round(p * 100) + '%'; }, isCancelled: () => cancel });
      busy = null;
      if (!items.length) { toast('인식된 말이 없어요. 소리가 작거나 음악만 있는 영상일 수 있어요.'); rerender(); return; }
      const k = addCaptions(items, P.capStyle || 'basic', { replace: true });
      toast(`자막 ${k}개를 만들었어요${language ? ' · 언어 ' + language : ''}`);
    } catch (e) {
      busy = null;
      if (e.cancelled) toast('자막 만들기를 취소했어요');
      else toast(e.message === 'login' ? '로그인이 필요해요.' : e.message || '자막을 만들지 못했어요.', 4500);
    }
    rerender();
  } }, icon('wave', 18), busy ? '만드는 중…' : '자동 자막 만들기');
  function rerenderBusy() { go.disabled = true; go.lastChild.textContent = '만드는 중…'; prog.style.display = ''; cancelBtn.style.display = ''; }
  const cancelBtn = h('button', { class: 'btn sm full', style: { display: busy ? '' : 'none' }, onclick: () => busy?.cancel() }, '취소');

  panel.append(file,
    h('div', { class: 'cap-card' },
      h('div', { class: 'cap-card-h' }, icon('wave', 18), h('b', {}, '자동 자막')),
      h('p', { class: 'muted small' }, '영상 속 말소리를 글자로 바꿔 자막을 만들어요. 소리만 서버로 보내고, 처리 후 바로 지워요.'),
      h('div', { class: 'row' }, h('span', { class: 'rl' }, '말하는 언어'), langSel),
      go, prog, status, cancelBtn,
      loggedIn() ? null : h('p', { class: 'muted tiny' }, '로그인이 필요해요. 가입하면 하루 60분까지 무료로 쓸 수 있어요.')),
    h('div', { class: 'btn-row' },
      h('button', { class: 'btn sm', onclick: () => file.click() }, icon('upload', 15), 'SRT·VTT 가져오기'),
      h('button', { class: 'btn sm', onclick: () => { const t = S.time; addCaptions([{ start: t, end: t + 2.5, text: '새 자막' }]); rerender(); } }, icon('plus', 15), '자막 추가')));

  // 스타일
  const grid = h('div', { class: 'capstyle-grid' });
  for (const st of CAPTION_STYLES) {
    const t = st.t;
    const css = { fontFamily: `"${t.font || 'Noto Sans KR'}", "Noto Sans KR", sans-serif`, fontWeight: t.bold === false ? 400 : 800, color: t.color, background: t.bg ? t.bgColor : 'transparent', borderRadius: t.bg ? '8px' : 0, padding: t.bg ? '1px 8px' : 0, WebkitTextStroke: t.stroke ? '1px ' + t.strokeColor : '', textShadow: t.shadow ? `0 0 6px ${t.shadowColor || '#000'}` : '' };
    ensureFont(t.font || 'Noto Sans KR');
    grid.append(h('button', { class: 'capstyle' + ((P.capStyle || 'basic') === st.id ? ' on' : ''), onclick: () => { if (clips.length) { restyleCaptions(st.id); } else P.capStyle = st.id; rerender(); } }, h('div', { class: 'pv' }, h('span', { style: css }, '자막 예시')), h('small', {}, st.name)));
  }
  panel.append(h('h4', { class: 'cap-h' }, '자막 스타일 ', h('span', { class: 'muted small' }, clips.length ? '(모든 자막에 적용)' : '(새 자막에 적용)')), grid);

  // 목록
  panel.append(h('h4', { class: 'cap-h' }, `자막 목록 ${clips.length ? `(${clips.length})` : ''}`));
  if (!clips.length) panel.append(h('div', { class: 'empty-box' }, icon('wave', 28), h('p', {}, '아직 자막이 없어요. 자동 자막을 만들거나 SRT를 가져오세요.')));
  const list = h('div', { class: 'cap-list' });
  for (const c of clips) {
    const ta = h('textarea', { class: 'cap-text', rows: 1, value: c.text.content });
    const fit = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
    ta.addEventListener('input', () => { c.text.content = ta.value; emit('livechange'); fit(); });
    ta.addEventListener('change', () => { if (!ta.value.trim()) { S.project.clips = S.project.clips.filter(x => x.id !== c.id); } commit(); rerender(); });
    setTimeout(fit, 0);
    list.append(h('div', { class: 'cap-row' + (S.sel === c.id ? ' on' : ''), 'data-id': c.id },
      h('button', { class: 'cap-time', title: '이 자막으로 이동', onclick: () => { seek(c.start + 0.01); select(c.id); } }, fmtTime(c.start), h('small', {}, fmtTime(c.start + c.dur))),
      ta,
      h('button', { class: 'mini', title: '삭제', onclick: () => { S.project.clips = S.project.clips.filter(x => x.id !== c.id); commit(); rerender(); } }, icon('trash', 14))));
  }
  panel.append(list);
  if (clips.length) panel.append(
    h('h4', { class: 'cap-h' }, '내보내기'),
    h('div', { class: 'btn-row' }, h('button', { class: 'btn sm', onclick: saveSrt }, 'SRT 저장'), h('button', { class: 'btn sm', onclick: saveVtt }, 'VTT 저장'), h('button', { class: 'btn sm', onclick: saveTxt }, '텍스트 저장'),
      h('button', { class: 'btn sm danger', onclick: async () => { if (await confirmBox('자막 모두 지우기', `자막 ${clips.length}개를 모두 지울까요?`, '지우기')) { S.project.clips = S.project.clips.filter(c => !c.cap); commit(); rerender(); } } }, '모두 지우기')),
    h('p', { class: 'muted tiny' }, '영상을 내보낼 때 "SRT도 함께 저장"을 켜면 자막 파일이 같이 저장돼요.'));
}
