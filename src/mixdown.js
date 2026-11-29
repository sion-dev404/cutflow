// 타임라인의 모든 소리를 한 번에 섞어 AudioBuffer로 만듦 (내보내기·자동 자막에서 사용)
import { S, trackById, projDur, isAV } from './store.js';

const decoded = new Map(); // mediaId|rate -> AudioBuffer | null

async function bytesOf(m) {
  if (m.blob) return m.blob.arrayBuffer();
  const r = await fetch(m.url);
  if (!r.ok) throw new Error('소리 파일을 받지 못했어요');
  return r.arrayBuffer();
}

async function viaMediabunny(m, rate) {
  const mb = await import('mediabunny');
  const input = new mb.Input({ source: m.blob ? new mb.BlobSource(m.blob) : new mb.UrlSource(m.url), formats: mb.ALL_FORMATS });
  const track = await input.getPrimaryAudioTrack();
  if (!track) return null;
  const parts = [];
  let ch = 1, sr = rate;
  for await (const w of new mb.AudioBufferSink(track).buffers()) { parts.push(w); ch = Math.max(ch, w.buffer.numberOfChannels); sr = w.buffer.sampleRate; }
  if (!parts.length) return null;
  const end = parts[parts.length - 1].timestamp + parts[parts.length - 1].duration;
  const out = new AudioBuffer({ length: Math.ceil(end * sr), numberOfChannels: ch, sampleRate: sr });
  for (const w of parts) {
    const off = Math.round(w.timestamp * sr);
    for (let c = 0; c < ch; c++) {
      const src = w.buffer.getChannelData(Math.min(c, w.buffer.numberOfChannels - 1));
      out.getChannelData(c).set(src.subarray(0, Math.max(0, Math.min(src.length, out.length - off))), Math.max(0, off));
    }
  }
  return out;
}

async function decode(m, ctx) {
  const key = m.id + '|' + ctx.sampleRate;
  if (decoded.has(key)) return decoded.get(key);
  let buf = null;
  try {
    const ab = await bytesOf(m);
    buf = await new Promise((res, rej) => { const p = ctx.decodeAudioData(ab, res, rej); if (p?.then) p.then(res, rej); });
  } catch {
    try { buf = await viaMediabunny(m, ctx.sampleRate); } catch { buf = null; }
  }
  decoded.set(key, buf);
  return buf;
}

// 소리가 들어가는 클립이 있는지
export function hasAudio() {
  return S.project.clips.some(c => isAV(c) && !c.muted && !trackById(c.track)?.muted && c.volume > 0);
}

export async function renderMix({ sampleRate = 48000, channels = 2, from = 0, to = projDur(), onStep, filter } = {}) {
  const len = Math.max(1, Math.ceil((to - from) * sampleRate));
  const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const oc = new AC(channels, len, sampleRate);
  const clips = S.project.clips.filter(c => isAV(c) && !c.muted && !trackById(c.track)?.muted && c.volume > 0 && c.start < to && c.start + c.dur > from && (!filter || filter(c)));
  let i = 0;
  for (const c of clips) {
    onStep?.(i++ / Math.max(1, clips.length));
    const m = S.media.get(c.mediaId); if (!m) continue;
    const buf = await decode(m, oc); if (!buf) continue;
    const src = oc.createBufferSource(); src.buffer = buf; src.playbackRate.value = c.speed;
    const g = oc.createGain();
    const t0 = c.start - from, t1 = t0 + c.dur;
    const v = c.volume;
    g.gain.setValueAtTime(c.fadeIn > 0 ? 0 : v, Math.max(0, t0));
    if (c.fadeIn > 0) g.gain.linearRampToValueAtTime(v, Math.max(0, t0 + c.fadeIn));
    if (c.fadeOut > 0) { g.gain.setValueAtTime(v, Math.max(0, t1 - c.fadeOut)); g.gain.linearRampToValueAtTime(0, Math.max(0, t1)); }
    src.connect(g); g.connect(oc.destination);
    // 내보내기 구간보다 먼저 시작한 클립은 앞부분을 건너뜀
    const skip = Math.max(0, -t0);
    src.start(Math.max(0, t0), c.in + skip * c.speed, (c.dur - skip) * c.speed);
  }
  onStep?.(1);
  const out = await new Promise((res, rej) => { oc.oncomplete = e => res(e.renderedBuffer); const p = oc.startRendering(); if (p?.then) p.then(res, rej); });
  return out;
}

export function clearMixCache() { decoded.clear(); }
