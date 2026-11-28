// 미디어 가져오기: 길이·크기 확인, 썸네일, 파형, 녹화
import { S, db, emit } from './store.js';
import { uid, toast } from './ui.js';

export function typeOf(file) {
  const t = file.type || '';
  if (t.startsWith('video/')) return 'video';
  if (t.startsWith('image/')) return 'image';
  if (t.startsWith('audio/')) return 'audio';
  const ext = (file.name || '').split('.').pop().toLowerCase();
  if (['mp4', 'mov', 'webm', 'mkv', 'm4v', 'avi', '3gp', 'ogv'].includes(ext)) return 'video';
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'avif', 'heic'].includes(ext)) return 'image';
  if (['mp3', 'wav', 'm4a', 'aac', 'ogg', 'oga', 'flac', 'opus', 'weba'].includes(ext)) return 'audio';
  return null;
}

function waitEvent(el, ev, ms = 15000) {
  return new Promise((res, rej) => {
    const ok = () => { clean(); res(); };
    const bad = () => { clean(); rej(new Error('load')); };
    const to = setTimeout(bad, ms);
    const clean = () => { clearTimeout(to); el.removeEventListener(ev, ok); el.removeEventListener('error', bad); };
    el.addEventListener(ev, ok); el.addEventListener('error', bad);
  });
}

async function fixDuration(el, hint) {
  if (isFinite(el.duration) && el.duration > 0) return el.duration;
  // MediaRecorder로 만든 파일은 길이가 Infinity로 나오는 일이 있어서 끝으로 한 번 이동해 본다
  try {
    el.currentTime = 1e7;
    await waitEvent(el, 'durationchange', 4000).catch(() => {});
    await new Promise(r => setTimeout(r, 100));
  } catch {}
  const d = isFinite(el.duration) && el.duration > 0 ? el.duration : hint || 5;
  el.currentTime = 0;
  return d;
}

async function probeVideo(url, hint) {
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
  await waitEvent(v, 'loadedmetadata');
  const duration = await fixDuration(v, hint);
  const w = v.videoWidth, h = v.videoHeight;
  // 썸네일 띠 (최대 8장)
  let thumbs = null, poster = null;
  try {
    const n = Math.max(1, Math.min(8, Math.ceil(duration / 3)));
    const th = 60, tw = Math.max(20, Math.round(th * (w / h || 16 / 9)));
    const cv = document.createElement('canvas'); cv.width = tw * n; cv.height = th;
    const cx = cv.getContext('2d');
    for (let i = 0; i < n; i++) {
      v.currentTime = Math.min(duration - 0.05, (duration / n) * i + 0.05);
      await waitEvent(v, 'seeked', 5000);
      cx.drawImage(v, i * tw, 0, tw, th);
    }
    thumbs = cv.toDataURL('image/jpeg', 0.6);
    poster = sliceFirst(cv, tw, th);
  } catch (e) { console.warn('썸네일 실패', e); }
  v.removeAttribute('src'); v.load();
  return { duration, w, h, thumbs, poster };
}
function sliceFirst(cv, tw, th) {
  const c = document.createElement('canvas'); c.width = tw * 2; c.height = th * 2;
  c.getContext('2d').drawImage(cv, 0, 0, tw, th, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.7);
}

async function probeAudio(url, hint) {
  const a = document.createElement('audio');
  a.preload = 'auto'; a.src = url;
  await waitEvent(a, 'loadedmetadata');
  const duration = await fixDuration(a, hint);
  a.removeAttribute('src'); a.load();
  return { duration };
}

async function probeImage(url) {
  const i = new Image(); i.src = url;
  await (i.decode ? i.decode() : waitEvent(i, 'load'));
  const th = 120, tw = Math.round(th * i.naturalWidth / i.naturalHeight) || th;
  const cv = document.createElement('canvas'); cv.width = tw; cv.height = th;
  cv.getContext('2d').drawImage(i, 0, 0, tw, th);
  const thumbs = cv.toDataURL('image/jpeg', 0.7);
  return { w: i.naturalWidth, h: i.naturalHeight, duration: 5, thumbs, poster: thumbs };
}

async function waveform(blob) {
  if (blob.size > 160 * 1024 * 1024) return null;
  const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!AC) return null;
  const ac = new AC(1, 44100, 44100);
  const buf = await new Promise((res, rej) => {
    blob.arrayBuffer().then(ab => {
      const p = ac.decodeAudioData(ab, res, rej);
      if (p && p.then) p.then(res, rej);
    }, rej);
  });
  const n = Math.max(50, Math.min(3000, Math.round(buf.duration * 30)));
  const ch = buf.getChannelData(0);
  const step = Math.floor(ch.length / n) || 1;
  const peaks = new Float32Array(n);
  let mx = 0.0001;
  for (let i = 0; i < n; i++) {
    let m = 0;
    for (let j = i * step, e = Math.min(ch.length, j + step); j < e; j += 4) { const v = Math.abs(ch[j]); if (v > m) m = v; }
    peaks[i] = m; if (m > mx) mx = m;
  }
  const cv = document.createElement('canvas'); cv.width = n; cv.height = 48;
  const cx = cv.getContext('2d');
  cx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < n; i++) { const hh = Math.max(1, (peaks[i] / mx) * 46); cx.fillRect(i, 24 - hh / 2, 1, hh); }
  return cv.toDataURL('image/png');
}

export async function addBlob(blob, name, type, hint = {}) {
  const P = S.project;
  const m = { id: hint.id || uid(), projectId: P.id, name: name || '미디어', type, blob, url: URL.createObjectURL(blob), duration: 0, w: 0, h: 0, thumbs: null, poster: null, wave: null, added: Date.now(), kind: hint.kind || null };
  try {
    if (type === 'video') Object.assign(m, await probeVideo(m.url, hint.duration));
    else if (type === 'audio') Object.assign(m, await probeAudio(m.url, hint.duration));
    else if (type === 'image') Object.assign(m, await probeImage(m.url));
  } catch (e) {
    console.warn('미디어 열기 실패', name, e);
    URL.revokeObjectURL(m.url);
    toast(`"${m.name}" 파일을 열 수 없어요. 이 기기가 지원하지 않는 형식일 수 있어요.`, 4000);
    return null;
  }
  if (type === 'video' || type === 'audio') { try { m.wave = await waveform(blob); } catch {} }
  S.media.set(m.id, m);
  const { url, ...rec } = m;
  try { await db.put('media', rec); } catch (e) { console.warn(e); toast('저장 공간이 부족해서 파일을 보관하지 못했어요.'); }
  emit('media');
  return m;
}

export async function importFiles(files) {
  const list = [...files];
  const out = [];
  for (const f of list) {
    const type = typeOf(f);
    if (!type) { toast(`"${f.name}"은(는) 지원하지 않는 파일이에요.`); continue; }
    toast(`가져오는 중: ${f.name}`, 1500);
    const m = await addBlob(f, f.name, type);
    if (m) out.push(m);
  }
  return out;
}

export async function loadProjectMedia(pid) {
  S.media.clear();
  const recs = await db.byProject(pid);
  for (const r of recs) S.media.set(r.id, { ...r, url: URL.createObjectURL(r.blob) });
  // 인터넷 자료는 주소만 기억하고 있다가 그대로 불러옴 (기기에 저장하지 않음)
  for (const [id, info] of Object.entries(S.project?.mediaInfo || {})) {
    if (info.remote && !S.media.has(id)) S.media.set(id, { ...info, id, url: info.remote, thumbs: info.poster, added: info.added || 0 });
  }
  emit('media');
}

// 인터넷 자료 추가: 파일을 내려받지 않고 주소로 연결
export function addRemote(rec) {
  const P = S.project;
  const id = rec.id || uid();
  const m = { id, name: rec.name || '자료', type: rec.type, url: rec.url, remote: rec.url, poster: rec.poster || null, thumbs: rec.poster || null,
    duration: rec.duration || (rec.type === 'image' ? 5 : 10), w: rec.w || 1920, h: rec.h || 1080, credit: rec.credit || null, kind: rec.kind || 'stock', added: Date.now(), wave: null };
  S.media.set(id, m);
  P.mediaInfo = P.mediaInfo || {};
  P.mediaInfo[id] = { name: m.name, type: m.type, remote: m.remote, poster: m.poster, duration: m.duration, w: m.w, h: m.h, credit: m.credit, kind: m.kind, added: m.added };
  emit('media');
  return m;
}

export async function deleteMedia(id) {
  const m = S.media.get(id); if (!m) return;
  S.media.delete(id);
  if (m.remote) { delete S.project?.mediaInfo?.[id]; emit('media'); return; }
  URL.revokeObjectURL(m.url);
  await db.del('media', id);
  emit('media');
}

// ---------- 녹화 ----------
export function pickMime(kind) {
  const list = kind === 'audio'
    ? ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg']
    : ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  if (!window.MediaRecorder) return null;
  return list.find(t => MediaRecorder.isTypeSupported?.(t)) || '';
}
export const canRecord = {
  camera: !!navigator.mediaDevices?.getUserMedia && !!window.MediaRecorder,
  mic: !!navigator.mediaDevices?.getUserMedia && !!window.MediaRecorder,
  screen: !!navigator.mediaDevices?.getDisplayMedia && !!window.MediaRecorder,
};
export async function startRecording(kind) {
  let stream;
  if (kind === 'screen') stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true });
  else if (kind === 'camera') stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: true });
  else stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const mime = pickMime(kind === 'mic' ? 'audio' : 'video');
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  const chunks = [];
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  const started = performance.now();
  rec.start(250);
  let onEnd;
  stream.getVideoTracks()[0]?.addEventListener('ended', () => { if (rec.state !== 'inactive') onEnd?.(); });
  return {
    stream, started,
    onEnded(f) { onEnd = f; },
    stop: () => new Promise(res => {
      rec.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        res({ blob: new Blob(chunks, { type: rec.mimeType || mime || 'video/webm' }), duration: (performance.now() - started) / 1000 });
      };
      if (rec.state !== 'inactive') rec.stop(); else rec.onstop();
    }),
  };
}
