// 내보내기: 캔버스 + 오디오를 MediaRecorder로 녹화 (실시간)
import { S, projDur, emit } from './store.js';
import { audioCtx, recordStream, setTarget, seek, play, pause, mediaReady, renderFrame, drawNow, view } from './engine.js';
import { h, modal, toast, download, fmtTime } from './ui.js';
import { icon } from './icons.js';
import { fastSupport, fastExport } from './fastexport.js';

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
  return h('div', {}, h('div', { class: 'rl-block' }, '사용한 인터넷 자료 출처'), h('p', { class: 'muted small' }, 'CC BY·CC BY-SA 자료는 영상 설명란 등에 출처를 적어야 해요. 아래 내용을 그대로 붙여 넣으세요.'), ta,
    h('button', { class: 'btn sm', onclick: () => { navigator.clipboard?.writeText(t).then(() => toast('출처를 복사했어요'), () => { ta.select(); }); } }, '출처 복사'));
}

function formats() {
  const out = [];
  if (!window.MediaRecorder) return out;
  const ok = t => MediaRecorder.isTypeSupported?.(t);
  const mp4 = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4'].find(ok);
  if (mp4) out.push({ id: 'mp4', label: 'MP4 (어디서나 재생)', mime: mp4, ext: 'mp4' });
  const webm = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(ok);
  if (webm) out.push({ id: 'webm', label: 'WebM (작은 용량)', mime: webm, ext: 'webm' });
  const aud = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(ok);
  if (aud) out.push({ id: 'audio', label: '소리만 (' + (aud.includes('mp4') ? 'M4A' : 'WebM') + ')', mime: aud, ext: aud.includes('mp4') ? 'm4a' : 'webm', audioOnly: true });
  return out;
}

export function openExport() {
  const P = S.project;
  const dur = projDur();
  if (dur <= 0) { toast('먼저 타임라인에 무언가를 추가해 주세요.'); return; }
  const fm = formats();
  const short = Math.min(P.w, P.h);
  const qualities = [[480, '480p (빠름)'], [720, '720p (HD)'], [1080, '1080p (풀HD)']].filter(([q]) => q <= Math.max(short, 480));
  let fmt = fm[0]?.id, q = 1080 <= short ? 1080 : 720, fps = 30, fast = false;
  const body = h('div', { class: 'export-box' });
  const draw = () => {
    body.innerHTML = '';
    if (!fm.length) { body.append(h('p', {}, '이 브라우저는 동영상 저장(MediaRecorder)을 지원하지 않아요. 최신 크롬·엣지·사파리·삼성 인터넷에서 열어 주세요.')); return; }
    body.append(
      h('div', { class: 'rl-block' }, '파일 형식'),
      h('div', { class: 'chips' }, fm.map(f => h('button', { class: 'chip' + (fmt === f.id ? ' on' : ''), onclick: () => { fmt = f.id; draw(); } }, f.label))),
      fm.find(f => f.id === fmt)?.audioOnly ? null : h('div', {},
        h('div', { class: 'rl-block' }, '화질'),
        h('div', { class: 'chips' }, qualities.map(([v, t]) => h('button', { class: 'chip' + (q === v ? ' on' : ''), onclick: () => { q = v; draw(); } }, t))),
        h('div', { class: 'rl-block' }, '초당 프레임'),
        h('div', { class: 'chips' }, [24, 30, 60].map(v => h('button', { class: 'chip' + (fps === v ? ' on' : ''), onclick: () => { fps = v; draw(); } }, v + 'fps')))),
      h('p', { class: 'muted small' }, `길이 ${fmtTime(dur)} — 내보내기는 영상 길이만큼 시간이 걸려요. 끝날 때까지 이 탭을 열어 두세요.`),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', onchange: e => (fast = e.target.checked) }), ' 빠른 내보내기(WebCodecs, 지원 브라우저에서만)'),
      h('button', { class: 'btn', onclick: () => { snapshot(); } }, icon('image', 18), '지금 화면을 사진(PNG)으로 저장'),
      creditsBox(),
    );
  };
  draw();
  modal({ title: '동영상 내보내기', body, actions: fm.length ? [{ label: '취소' }, { label: '내보내기 시작', primary: true, onClick: async () => { if (fast && !await fastSupport()) { toast('이 브라우저에서는 빠른 내보내기를 쓸 수 없어 기존 방식으로 저장해요.'); fast = false; } run(fm.find(f => f.id === fmt), q, fps, fast); } }] : [{ label: '닫기' }] });
}

function snapshot() {
  const P = S.project;
  const cv = document.createElement('canvas'); cv.width = P.w; cv.height = P.h;
  renderFrame(cv.getContext('2d'), cv.width, cv.height, S.time);
  cv.toBlob(b => download(b, `${P.name}-${fmtTime(S.time).replace(/[:.]/g, '-')}.png`), 'image/png');
}

async function run(f, q, fps, fast = false) {
  const P = S.project;
  const dur = projDur();
  if (fast && !f.audioOnly) {
    const progress = h('div', {}, h('div', { class: 'pbar' }, h('div', { class: 'pbar-fill', style: { width: '0%' } })), h('div', { class: 'muted' }, '준비 중…'));
    const close = modal({ title: '빠르게 내보내는 중…', body: progress, actions: [] });
    const bar = progress.querySelector('.pbar-fill'), label = progress.lastChild;
    try {
      const out = await fastExport({ container: f.id, height: q, fps, onProgress: x => { bar.style.width = `${Math.round((x.p || 0) * 100)}%`; label.textContent = x.phase || '처리 중…'; } });
      close(); download(out.blob, `${P.name || '동영상'}.${f.ext}`); toast('빠른 내보내기가 끝났어요');
    } catch (e) { close(); if (!e.cancelled) toast(e.message || '빠른 내보내기에 실패했어요'); }
    return;
  }
  pause();
  audioCtx();
  const short = Math.min(P.w, P.h), sc = q / short;
  const cv = document.createElement('canvas');
  cv.width = Math.round(P.w * sc / 2) * 2; cv.height = Math.round(P.h * sc / 2) * 2;
  const tracks = [];
  if (!f.audioOnly) {
    if (!cv.captureStream) { toast('이 브라우저는 캔버스 녹화를 지원하지 않아요.'); return; }
    // 프레임을 직접 밀어 넣을 수 있으면 그 방식을 씀 (창이 가려져도 안정적)
    const probe = cv.captureStream(0).getVideoTracks()[0];
    if (probe && typeof probe.requestFrame === 'function') {
      tracks.push(probe);
      let last = -1;
      view.onFrame = () => { const now = performance.now(); if (now - last >= 1000 / fps - 2) { last = now; probe.requestFrame(); } };
    } else {
      probe?.stop();
      tracks.push(...cv.captureStream(fps).getVideoTracks());
    }
  }
  const ac = audioCtx();
  if (ac && ac.state !== 'running') { try { await Promise.race([ac.resume(), new Promise(r => setTimeout(r, 500))]); } catch {} }
  const as = recordStream();
  // 오디오 엔진이 멈춰 있으면 소리 트랙 때문에 영상 시간이 꼬이므로 빼고 녹화
  if (as && ac?.state === 'running') tracks.push(...as.getAudioTracks());
  else if (f.audioOnly) { toast('소리 장치를 켤 수 없어요. 화면을 한 번 누른 뒤 다시 시도해 주세요.'); return; }
  else toast('소리를 켤 수 없어 영상만 저장해요. 화면을 한 번 누른 뒤 다시 하면 소리도 들어가요.', 4000);
  const stream = new MediaStream(tracks);
  const bps = f.audioOnly ? undefined : Math.round(cv.width * cv.height * fps * 0.12);
  let rec;
  try { rec = new MediaRecorder(stream, { mimeType: f.mime, videoBitsPerSecond: bps, audioBitsPerSecond: 192000 }); }
  catch { rec = new MediaRecorder(stream); }
  const chunks = [];
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);

  let cancelled = false;
  const bar = h('div', { class: 'pbar-fill' });
  const label = h('div', { class: 'muted' }, '준비 중…');
  const close = modal({ title: '내보내는 중…', body: h('div', {}, h('div', { class: 'pbar' }, bar), label, h('p', { class: 'muted small' }, '다른 탭으로 넘어가면 녹화가 멈출 수 있어요.')),
    actions: [{ label: '취소', onClick: () => { cancelled = true; finish(); } }] });

  S.exporting = true; setTarget(cv);
  document.body.classList.add('exporting');
  seek(0);
  // 첫 화면 영상이 준비될 때까지 잠깐 기다림
  const t0 = performance.now();
  while (!mediaReady() && performance.now() - t0 < 4000) { await new Promise(r => setTimeout(r, 80)); seek(0); }
  drawNow();
  await new Promise(r => setTimeout(r, 150));
  if (cancelled) return;

  const onTime = () => {
    const p = Math.min(1, S.time / dur);
    bar.style.width = (p * 100).toFixed(1) + '%';
    label.textContent = `${fmtTime(S.time)} / ${fmtTime(dur)} (${Math.round(p * 100)}%)`;
  };
  const iv = setInterval(onTime, 200);
  const stopped = new Promise(r => (rec.onstop = r));
  rec.start(500);
  play();
  await new Promise(r => { const chk = setInterval(() => { if (!S.playing || cancelled) { clearInterval(chk); r(); } }, 50); });
  // 마지막 프레임과 소리가 들어가도록 아주 잠깐 더 녹화
  await new Promise(r => setTimeout(r, 250));
  finish();

  async function finish() {
    if (!S.exporting) return;
    clearInterval(iv);
    pause();
    if (rec.state !== 'inactive') { rec.stop(); await stopped; }
    tracks.forEach(t => { if (t.kind === 'video') t.stop(); });
    S.exporting = false; setTarget(null); view.onFrame = null;
    document.body.classList.remove('exporting');
    close();
    seek(0);
    if (cancelled) { toast('내보내기를 취소했어요'); return; }
    const blob = new Blob(chunks, { type: (rec.mimeType || f.mime).split(';')[0] });
    const name = `${P.name || '동영상'}.${f.ext}`;
    download(blob, name);
    modal({ title: '내보내기 완료', body: h('div', {}, h('p', {}, `"${name}" 파일을 저장했어요 (${(blob.size / 1048576).toFixed(1)}MB).`),
      f.audioOnly ? h('audio', { controls: true, src: URL.createObjectURL(blob), style: { width: '100%' } }) : h('video', { controls: true, playsinline: true, src: URL.createObjectURL(blob), class: 'result-video' }),
      h('p', { class: 'muted small' }, '휴대폰에서는 다운로드 폴더나 파일 앱에서 찾을 수 있어요.')),
      actions: [{ label: '다시 저장', onClick: () => { download(blob, name); return false; } }, { label: '확인', primary: true }] });
    emit('exported');
  }
}
