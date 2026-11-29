// 내보내기 화면: 빠른 방식(WebCodecs)이 기본, 지원하지 않는 브라우저에서만 실시간 방식으로 대체
import { S, projDur, emit } from './store.js';
import { audioCtx, recordStream, setTarget, seek, play, pause, mediaReady, renderFrame, drawNow, view, preloadAllImages } from './engine.js';
import { h, modal, toast, download, fmtTime } from './ui.js';
import { icon } from './icons.js';
import { fastSupport, fastExport, exportAudio, canEncodeSize, sizeFor, estimateBytes } from './fastexport.js';
import { captionItems } from './captions.js';
import { ensureFont } from './inspector.js';
import { subtitlesToSrt } from './subtitles.js';

// 인터넷 자료를 썼다면 출처 목록 (영상 설명란에 붙여 넣기 좋게)
export function creditsText() {
  const used = new Set(S.project.clips.map(c => c.mediaId).filter(Boolean));
  const lines = [];
  for (const id of used) { const m = S.media.get(id); if (m?.credit) lines.push(`${m.credit.title || m.name} — ${m.credit.author}, ${m.credit.license} (${m.credit.source})${m.credit.url ? ' ' + m.credit.url : ''}`); }
  return lines.join('\n');
}
function creditsBox() {
  const t = creditsText(); if (!t) return null;
  const ta = h('textarea', { class: 'inp credits-box', readonly: true }, t);
  return h('div', { class: 'opt' }, h('div', { class: 'rl-block' }, '사용한 인터넷 자료 출처'), h('p', { class: 'muted small' }, 'CC BY·CC BY-SA 자료는 영상 설명란 등에 출처를 적어야 해요. 아래 내용을 그대로 붙여 넣으세요.'), ta,
    h('button', { class: 'btn sm', onclick: () => { navigator.clipboard?.writeText(t).then(() => toast('출처를 복사했어요'), () => ta.select()); } }, '출처 복사'));
}

const HEIGHTS = [[480, '480p'], [720, '720p HD'], [1080, '1080p 풀HD'], [1440, '1440p 2K'], [2160, '2160p 4K']];
const QUALITIES = [['low', '작은 용량'], ['medium', '보통'], ['high', '높음'], ['veryhigh', '최고']];
const PRESETS = [
  { id: 'std', name: '유튜브·일반', desc: '1080p · 30fps', set: { height: 1080, fps: 30, quality: 'high' } },
  { id: 'smooth', name: '부드럽게', desc: '1080p · 60fps', set: { height: 1080, fps: 60, quality: 'high' } },
  { id: 'share', name: '빠른 공유', desc: '720p · 작은 용량', set: { height: 720, fps: 30, quality: 'medium' } },
  { id: 'best', name: '최고 화질', desc: '가능한 최대 해상도', set: { height: 2160, fps: 30, quality: 'veryhigh' } },
];

const fmtBytes = n => n >= 1073741824 ? (n / 1073741824).toFixed(2) + 'GB' : n >= 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB';
const fmtEta = s => (s == null || !isFinite(s)) ? '계산 중…' : s < 60 ? Math.ceil(s) + '초' : Math.floor(s / 60) + '분 ' + Math.ceil(s % 60) + '초';

export async function openExport() {
  const P = S.project;
  const dur = projDur();
  if (dur <= 0) { toast('먼저 타임라인에 무언가를 추가해 주세요.'); return; }
  const sup = await fastSupport().catch(() => null);
  const caps = captionItems();
  const short = Math.min(P.w, P.h);
  const st = { mode: 'video', container: 'mp4', height: Math.min(1080, Math.max(480, short >= 1080 ? 1080 : 720)), fps: 30, quality: 'high', audio: true, srt: caps.length > 0, hideCaps: false, aformat: 'm4a', preset: 'std' };
  const okMap = {}; // `${container}|${height}|${fps}` -> bool
  const body = h('div', { class: 'export-box' });
  const key = (c, hh, f) => `${c}|${hh}|${f}`;
  async function probe() {
    if (!sup) return;
    for (const c of ['mp4', 'webm']) for (const [hh] of HEIGHTS) for (const f of [30, 60]) {
      const [W, H] = sizeFor(hh);
      okMap[key(c, hh, f)] = (hh <= Math.max(short, 480) * 1.0 + 1 || hh === 480) ? await canEncodeSize(c, W, H, f) : false;
    }
    draw();
  }
  function maxOk(c, f) { return [...HEIGHTS].reverse().map(x => x[0]).find(hh => okMap[key(c, hh, f)] !== false && hh <= Math.max(short, 480)) || 480; }

  const draw = () => {
    body.innerHTML = '';
    const tabs = h('div', { class: 'seg' }, [['video', '동영상'], ['audio', '소리만'], ['image', '현재 화면 사진']].map(([v, t]) => h('button', { class: st.mode === v ? 'on' : '', onclick: () => { st.mode = v; draw(); } }, t)));
    body.append(tabs);
    if (st.mode === 'image') {
      body.append(h('p', { class: 'muted' }, `지금 재생 위치(${fmtTime(S.time)})의 화면을 ${P.w}×${P.h} PNG 사진으로 저장해요.`));
      return;
    }
    if (st.mode === 'audio') {
      body.append(h('div', { class: 'opt' }, h('div', { class: 'rl-block' }, '형식'), h('div', { class: 'chips' }, [['m4a', 'M4A (AAC, 작은 용량)'], ['wav', 'WAV (무손실)'], ['webm', 'WebM (Opus)']].map(([v, t]) => h('button', { class: 'chip' + (st.aformat === v ? ' on' : ''), onclick: () => { st.aformat = v; draw(); } }, t)))),
        h('p', { class: 'muted small' }, `타임라인의 모든 소리(영상 소리, 음악, 효과음)를 섞어서 ${fmtTime(dur)} 길이로 저장해요.`));
      return;
    }
    body.append(
      h('div', { class: 'preset-row' }, PRESETS.map(p => h('button', { class: 'preset' + (st.preset === p.id ? ' on' : ''), onclick: () => {
        Object.assign(st, p.set, { preset: p.id });
        if (p.id === 'best') st.height = maxOk(st.container, st.fps);
        draw();
      } }, h('b', {}, p.name), h('small', {}, p.desc)))),
      h('div', { class: 'opt' }, h('div', { class: 'rl-block' }, '파일 형식'),
        h('div', { class: 'chips' }, [['mp4', 'MP4 · H.264 (어디서나 재생)'], ['webm', 'WebM · VP9 (작은 용량)']].map(([v, t]) => h('button', { class: 'chip' + (st.container === v ? ' on' : ''), disabled: sup && !sup[v], onclick: () => { st.container = v; draw(); } }, t)))),
      h('div', { class: 'opt' }, h('div', { class: 'rl-block' }, '해상도'),
        h('div', { class: 'chips' }, HEIGHTS.map(([v, t]) => {
          const [W, H] = sizeFor(v);
          const off = (v > Math.max(short, 480) + 1) || okMap[key(st.container, v, st.fps)] === false;
          return h('button', { class: 'chip' + (st.height === v ? ' on' : ''), disabled: off, title: off ? '이 기기에서는 만들 수 없거나 원본보다 커요' : `${W}×${H}`, onclick: () => { st.height = v; st.preset = ''; draw(); } }, t);
        }))),
      h('div', { class: 'opt two' },
        h('div', {}, h('div', { class: 'rl-block' }, '프레임'), h('div', { class: 'chips' }, [24, 30, 60].map(v => h('button', { class: 'chip' + (st.fps === v ? ' on' : ''), disabled: okMap[key(st.container, st.height, v)] === false, onclick: () => { st.fps = v; st.preset = ''; draw(); } }, v + 'fps')))),
        h('div', {}, h('div', { class: 'rl-block' }, '화질'), h('div', { class: 'chips' }, QUALITIES.map(([v, t]) => h('button', { class: 'chip' + (st.quality === v ? ' on' : ''), onclick: () => { st.quality = v; st.preset = ''; draw(); } }, t))))),
      h('div', { class: 'opt' },
        h('label', { class: 'row chk' }, h('input', { type: 'checkbox', checked: st.audio, onchange: e => { st.audio = e.target.checked; draw(); } }), h('span', {}, '소리 포함')),
        caps.length ? h('label', { class: 'row chk' }, h('input', { type: 'checkbox', checked: st.srt, onchange: e => { st.srt = e.target.checked; } }), h('span', {}, `자막 파일(SRT)도 함께 저장 — 자막 ${caps.length}개`)) : null,
        caps.length ? h('label', { class: 'row chk' }, h('input', { type: 'checkbox', checked: st.hideCaps, onchange: e => { st.hideCaps = e.target.checked; } }), h('span', {}, '자막을 영상에 넣지 않기 (SRT만 쓸 때)')) : null),
      h('div', { class: 'summary' },
        h('div', {}, icon('info', 15), ` ${sizeFor(st.height).join('×')} · ${st.fps}fps · 길이 ${fmtTime(dur)}`),
        h('div', {}, '예상 용량 약 ' + fmtBytes(estimateBytes({ height: st.height, fps: st.fps, quality: st.quality, audio: st.audio, dur }))),
        h('div', { class: fastContainer(sup, st.container) ? 'ok' : 'warn' }, !fastContainer(sup, st.container) ? '이 기기는 빠른 방식을 지원하지 않아 영상 길이만큼 걸려요' : fastContainer(sup, st.container) !== st.container ? `빠른 방식: 이 기기는 ${st.container.toUpperCase()}을 못 만들어 ${fastContainer(sup, st.container).toUpperCase()}로 저장돼요` : '빠른 방식: 영상 길이보다 훨씬 빨리 만들어요')),
      creditsBox() || '');
  };
  draw(); probe();
  modal({
    title: '내보내기', body, wide: true,
    actions: [{ label: '취소' }, { label: '내보내기 시작', primary: true, onClick: () => { start(st, sup); } }],
  });
}

function snapshot() {
  const P = S.project;
  const cv = document.createElement('canvas'); cv.width = P.w; cv.height = P.h;
  renderFrame(cv.getContext('2d'), cv.width, cv.height, S.time);
  cv.toBlob(b => download(b, `${P.name}-${fmtTime(S.time).replace(/[:.]/g, '-')}.png`), 'image/png');
}

function fastContainer(sup, want) {
  if (!sup) return null;
  if (sup[want]) return want;
  return sup.mp4 ? 'mp4' : sup.webm ? 'webm' : null;
}

async function start(st, sup) {
  const P = S.project, dur = projDur();
  const name = (P.name || '동영상').replace(/[\\/:*?"<>|]/g, '_');
  if (st.mode === 'image') { snapshot(); return; }

  // 큰 파일은 저장할 위치를 먼저 골라 디스크로 바로 흘려 씀 (크롬·엣지 데스크톱)
  let writable = null, handle = null;
  const bigBytes = estimateBytes({ height: st.height, fps: st.fps, quality: st.quality, audio: st.audio, dur });
  if (st.mode === 'video' && sup && window.showSaveFilePicker && bigBytes > 300 * 1048576) {
    try {
      handle = await window.showSaveFilePicker({ suggestedName: `${name}.${st.container}`, types: [{ description: '동영상', accept: { [st.container === 'webm' ? 'video/webm' : 'video/mp4']: ['.' + st.container] } }] });
      writable = await handle.createWritable();
    } catch (e) { if (e?.name === 'AbortError') return; writable = null; }
  }

  // 글꼴이 다 받아진 뒤에 시작 (안 그러면 첫 프레임 글자가 다른 글꼴로 나와요)
  await Promise.all([...new Set(P.clips.filter(c => c.kind === 'text').map(c => c.text.font))].map(f => ensureFont(f)));

  await preloadAllImages();

  let cancelled = false;
  const bar = h('div', { class: 'pbar-fill' });
  const phase = h('div', { class: 'prog-phase' }, '준비 중…');
  const stats = h('div', { class: 'muted small' });
  const close = modal({ title: '내보내는 중', body: h('div', {}, h('div', { class: 'pbar' }, bar), phase, stats, h('p', { class: 'muted small' }, fastContainer(sup, st.container) || st.mode === 'audio' ? '이 창을 닫지 마세요. 다른 탭을 봐도 계속 진행돼요.' : '다른 탭으로 넘어가면 녹화가 멈출 수 있어요.')),
    actions: [{ label: '취소', onClick: () => { cancelled = true; } }] });
  const onProgress = x => {
    bar.style.width = `${Math.round((x.p || 0) * 100)}%`;
    phase.textContent = `${x.phase || '처리 중…'} · ${Math.round((x.p || 0) * 100)}%`;
    stats.textContent = x.speed ? `속도 ${x.speed.toFixed(1)}배 · 남은 시간 약 ${fmtEta(x.eta)}${x.bytes ? ' · ' + fmtBytes(x.bytes) : ''}` : '';
  };

  try {
    if (st.mode === 'audio') {
      const out = await exportAudio({ format: st.aformat, onProgress });
      close(); finish(out.blob, `${name}.${st.aformat}`, 'audio', null);
      return;
    }
    // 고른 형식을 이 기기가 못 만들면, 만들 수 있는 다른 형식으로라도 빠른 방식을 씀
    const cont = fastContainer(sup, st.container);
    if (cont) {
      if (cont !== st.container) { toast(`이 기기는 ${st.container.toUpperCase()}을 빠르게 만들 수 없어 ${cont.toUpperCase()}로 저장해요`); st = { ...st, container: cont }; }
      const out = await fastExport({ container: st.container, height: st.height, fps: st.fps, quality: st.quality, audio: st.audio, writable, hideCaptions: st.hideCaps, onProgress, isCancelled: () => cancelled });
      close();
      if (out.saved) { toast(`저장했어요 · ${fmtBytes(out.size)} · ${out.seconds.toFixed(1)}초 걸렸어요`); if (st.srt) saveSrt(name); emit('exported'); return; }
      finish(out.blob, `${name}.${st.container}`, 'video', st, out.seconds);
      return;
    }
    close();
    await runLegacy(st, name);
  } catch (e) {
    close();
    try { await writable?.abort?.(); } catch {}
    if (e?.cancelled || cancelled) { toast('내보내기를 취소했어요'); return; }
    console.warn(e);
    modal({ title: '내보내기에 실패했어요', body: h('div', {}, h('p', {}, e?.message || '알 수 없는 오류가 났어요.'), e?.unsupported ? null : h('p', { class: 'muted small' }, '화질이나 프레임을 낮춰서 다시 해 보세요.')), actions: [{ label: '확인', primary: true }] });
  }

  function finish(blob, fname, kind, s, seconds) {
    download(blob, fname);
    if (s?.srt) saveSrt(name);
    const preview = kind === 'audio' ? h('audio', { controls: true, src: URL.createObjectURL(blob), style: { width: '100%' } }) : h('video', { controls: true, playsinline: true, src: URL.createObjectURL(blob), class: 'result-video' });
    const acts = [{ label: '다시 저장', onClick: () => { download(blob, fname); return false; } }];
    const file = new File([blob], fname, { type: blob.type });
    if (navigator.canShare?.({ files: [file] })) acts.push({ label: '공유', onClick: () => { navigator.share({ files: [file], title: fname }).catch(() => {}); return false; } });
    acts.push({ label: '확인', primary: true });
    modal({ title: '내보내기 완료', wide: true, body: h('div', {}, h('p', {}, `"${fname}" 파일을 저장했어요 (${fmtBytes(blob.size)}${seconds ? ` · ${seconds.toFixed(1)}초 만에 완료` : ''}).`), preview,
      h('p', { class: 'muted small' }, '휴대폰에서는 다운로드 폴더나 파일 앱에서 찾을 수 있어요.')), actions: acts });
    emit('exported');
  }
}

function saveSrt(name) {
  const items = captionItems();
  if (!items.length) return;
  download(new Blob(['﻿' + subtitlesToSrt(items)], { type: 'application/x-subrip;charset=utf-8' }), `${name}.srt`);
}

// ---- 실시간 녹화 방식 (WebCodecs를 못 쓰는 오래된 브라우저용) ----
function legacyFormats() {
  const out = {};
  if (!window.MediaRecorder) return out;
  const ok = t => MediaRecorder.isTypeSupported?.(t);
  const mp4 = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4'].find(ok);
  if (mp4) out.mp4 = { mime: mp4, ext: 'mp4' };
  const webm = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(ok);
  if (webm) out.webm = { mime: webm, ext: 'webm' };
  return out;
}

async function runLegacy(st, name) {
  const P = S.project, dur = projDur();
  const f = legacyFormats()[st.container] || legacyFormats().mp4 || legacyFormats().webm;
  if (!f) { toast('이 브라우저는 동영상 저장을 지원하지 않아요. 최신 크롬·엣지·사파리에서 열어 주세요.'); return; }
  pause(); audioCtx();
  const [CW, CH] = sizeFor(Math.min(st.height, 1080)), fps = st.fps;
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
  const tracks = [];
  if (!cv.captureStream) { toast('이 브라우저는 캔버스 녹화를 지원하지 않아요.'); return; }
  const probe = cv.captureStream(0).getVideoTracks()[0];
  if (probe && typeof probe.requestFrame === 'function') {
    tracks.push(probe);
    let last = -1;
    view.onFrame = () => { const now = performance.now(); if (now - last >= 1000 / fps - 2) { last = now; probe.requestFrame(); } };
  } else { probe?.stop(); tracks.push(...cv.captureStream(fps).getVideoTracks()); }
  const ac = audioCtx();
  if (ac && ac.state !== 'running') { try { await Promise.race([ac.resume(), new Promise(r => setTimeout(r, 500))]); } catch {} }
  const as = recordStream();
  if (st.audio && as && ac?.state === 'running') tracks.push(...as.getAudioTracks());
  const stream = new MediaStream(tracks);
  let rec;
  try { rec = new MediaRecorder(stream, { mimeType: f.mime, videoBitsPerSecond: Math.round(CW * CH * fps * 0.12), audioBitsPerSecond: 192000 }); } catch { rec = new MediaRecorder(stream); }
  const chunks = [];
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  let cancelled = false;
  const bar = h('div', { class: 'pbar-fill' }), label = h('div', { class: 'muted' }, '준비 중…');
  const close = modal({ title: '내보내는 중', body: h('div', {}, h('div', { class: 'pbar' }, bar), label, h('p', { class: 'muted small' }, '이 브라우저는 영상 길이만큼 걸려요. 다른 탭으로 넘어가면 녹화가 멈출 수 있어요.')), actions: [{ label: '취소', onClick: () => { cancelled = true; finish(); } }] });
  S.exporting = true; setTarget(cv); document.body.classList.add('exporting');
  seek(0);
  const t0 = performance.now();
  while (!mediaReady() && performance.now() - t0 < 4000) { await new Promise(r => setTimeout(r, 80)); seek(0); }
  drawNow(); await new Promise(r => setTimeout(r, 150));
  if (cancelled) return;
  const iv = setInterval(() => { const p = Math.min(1, S.time / dur); bar.style.width = (p * 100).toFixed(1) + '%'; label.textContent = `${fmtTime(S.time)} / ${fmtTime(dur)} (${Math.round(p * 100)}%)`; }, 200);
  const stopped = new Promise(r => (rec.onstop = r));
  rec.start(500); play();
  await new Promise(r => { const chk = setInterval(() => { if (!S.playing || cancelled) { clearInterval(chk); r(); } }, 50); });
  await new Promise(r => setTimeout(r, 250));
  finish();
  async function finish() {
    if (!S.exporting) return;
    clearInterval(iv); pause();
    if (rec.state !== 'inactive') { rec.stop(); await stopped; }
    tracks.forEach(t => { if (t.kind === 'video') t.stop(); });
    S.exporting = false; setTarget(null); view.onFrame = null; document.body.classList.remove('exporting');
    close(); seek(0);
    if (cancelled) { toast('내보내기를 취소했어요'); return; }
    const blob = new Blob(chunks, { type: (rec.mimeType || f.mime).split(';')[0] });
    download(blob, `${name}.${f.ext}`);
    if (st.srt) saveSrt(name);
    modal({ title: '내보내기 완료', wide: true, body: h('div', {}, h('p', {}, `"${name}.${f.ext}" 파일을 저장했어요 (${fmtBytes(blob.size)}).`), h('video', { controls: true, playsinline: true, src: URL.createObjectURL(blob), class: 'result-video' })), actions: [{ label: '다시 저장', onClick: () => { download(blob, `${name}.${f.ext}`); return false; } }, { label: '확인', primary: true }] });
    emit('exported');
  }
}
