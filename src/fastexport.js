// 빠른 내보내기: 프레임을 하나씩 정확히 계산해서 WebCodecs로 바로 압축 (실시간 녹화가 아님)
// - 영상 소스는 필요한 프레임만 정확한 시각으로 디코딩
// - 소리는 타임라인 전체를 한 번에 섞어서 인코딩
// - 파일 저장 위치를 고르면 디스크로 바로 흘려 써서 긴 4K 영상도 메모리 걱정 없음
import { S, projDur, trackById, spanEnd } from './store.js';
import { renderFrame, setFrameSource, flags, pause, seek, preloadAllImages } from './engine.js';
import { renderMix, hasAudio } from './mixdown.js';

let mb = null;
const lib = async () => (mb ||= await import('mediabunny'));

export async function fastSupport() {
  if (!window.VideoEncoder || !window.VideoFrame || !window.AudioEncoder) return null;
  const m = await lib();
  const out = { h264: false, vp9: false, av1: false, aac: false, opus: false };
  try { out.h264 = await m.canEncodeVideo('avc'); } catch {}
  try { out.vp9 = await m.canEncodeVideo('vp9'); } catch {}
  try { out.av1 = await m.canEncodeVideo('av1'); } catch {}
  try { out.aac = await m.canEncodeAudio('aac'); } catch {}
  try { out.opus = await m.canEncodeAudio('opus'); } catch {}
  out.mp4 = out.h264;
  out.webm = out.vp9 || out.av1;
  return out;
}

// 이 크기·프레임으로 이 기기가 인코딩할 수 있는지
export async function canEncodeSize(container, W, H, fps) {
  const m = await lib();
  const codecs = container === 'webm' ? ['vp9', 'av1', 'vp8'] : ['avc', 'hevc'];
  for (const c of codecs) { try { if (await m.canEncodeVideo(c, { width: W, height: H, frameRate: fps, bitrate: m.QUALITY_HIGH })) return true; } catch {} }
  return false;
}

export function sizeFor(height) {
  const P = S.project, sc = height / Math.min(P.w, P.h);
  return [Math.round(P.w * sc / 2) * 2, Math.round(P.h * sc / 2) * 2];
}

// 대략의 용량(바이트): 화질 단계별 비트레이트 추정
export function estimateBytes({ height, fps, quality, audio, dur }) {
  const [W, H] = sizeFor(height);
  const k = { low: 0.05, medium: 0.09, high: 0.14, veryhigh: 0.22 }[quality] || 0.14;
  const vbits = W * H * fps * k * (fps >= 50 ? 0.75 : 1);
  return Math.round(((vbits + (audio ? 160000 : 0)) * dur) / 8);
}

function countingWritable(writable, onSize) {
  let size = 0;
  return new WritableStream({
    write(chunk) { size = Math.max(size, chunk.position + chunk.data.byteLength); onSize?.(size); return writable.write(chunk); },
    close() { return writable.close(); },
    abort(r) { return writable.abort(r); },
  });
}

// 영상 클립마다 소스를 열어 둠
async function openVideos(W, H) {
  const m = await lib();
  const map = new Map();
  for (const c of S.project.clips) {
    if (c.kind !== 'video' || map.has(c.id)) continue;
    const media = S.media.get(c.mediaId); if (!media) continue;
    try {
      const input = new m.Input({ source: media.blob ? new m.BlobSource(media.blob) : new m.UrlSource(media.url), formats: m.ALL_FORMATS });
      const track = await input.getPrimaryVideoTrack();
      if (!track) continue;
      if (!(await track.canDecode())) { map.set(c.id, { unsupported: true, name: media.name }); continue; }
      const dw = await track.getDisplayWidth();
      // 원본이 훨씬 크면 내보낼 크기에 맞춰 줄여서 디코딩 (4K 원본 → 720p 내보내기가 훨씬 빨라짐)
      const want = Math.ceil(Math.max(W, H) * 1.25);
      const opts = { poolSize: 3 };
      if (dw > want) opts.width = want;
      map.set(c.id, { sink: new m.CanvasSink(track, opts), input, name: media.name });
    } catch (e) { map.set(c.id, { unsupported: true, name: media.name, err: e }); }
  }
  return map;
}

export async function fastExport({ container = 'mp4', height = 1080, fps = 30, quality = 'high', audio = true, writable = null, hideCaptions = false, onProgress, isCancelled }) {
  const m = await lib();
  const P = S.project;
  const dur = projDur();
  const [W, H] = sizeFor(height);
  const useAudio = audio && hasAudio();
  const q = { low: m.QUALITY_LOW, medium: m.QUALITY_MEDIUM, high: m.QUALITY_HIGH, veryhigh: m.QUALITY_VERY_HIGH }[quality] || m.QUALITY_HIGH;

  let written = 0;
  const target = writable ? new m.StreamTarget(countingWritable(writable, s => (written = s)), { chunked: true, chunkSize: 8 * 1024 * 1024 }) : new m.BufferTarget();
  const output = new m.Output({
    format: container === 'webm' ? new m.WebMOutputFormat() : new m.Mp4OutputFormat({ fastStart: writable ? false : 'in-memory' }),
    target,
  });
  const supported = output.format.getSupportedVideoCodecs();
  const vOrder = container === 'webm' ? ['vp9', 'av1', 'vp8'] : ['avc', 'hevc'];
  const vcodec = await m.getFirstEncodableVideoCodec(vOrder.filter(c => supported.includes(c)), { width: W, height: H, bitrate: q, frameRate: fps });
  if (!vcodec) throw new Error(`이 기기는 ${W}×${H} ${fps}fps 영상을 만들 수 없어요. 화질이나 프레임을 낮춰 보세요.`);

  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d', { alpha: false });
  const vsrc = new m.CanvasSource(cv, { codec: vcodec, bitrate: q, keyFrameInterval: 2 });
  output.addVideoTrack(vsrc, { frameRate: fps });

  let asrc = null;
  if (useAudio) {
    const aorder = container === 'webm' ? ['opus', 'vorbis'] : ['aac', 'opus'];
    const acodec = await m.getFirstEncodableAudioCodec(aorder.filter(c => output.format.getSupportedAudioCodecs().includes(c)), { numberOfChannels: 2, sampleRate: 48000 });
    if (acodec) { asrc = new m.AudioBufferSource({ codec: acodec, bitrate: m.QUALITY_HIGH }); output.addAudioTrack(asrc); }
  }

  pause();
  await preloadAllImages();
  const videos = await openVideos(W, H);
  const bad = [...videos.values()].filter(v => v.unsupported).map(v => v.name);
  if (bad.length) throw Object.assign(new Error(`이 브라우저에서 읽을 수 없는 영상이 있어요: ${[...new Set(bad)].join(', ')}\n(아이폰 HEVC 영상은 사파리나 최신 크롬에서 열어 보세요.)`), { unsupported: true });

  await output.start();
  const t0 = performance.now();
  if (asrc) {
    onProgress?.({ phase: '소리 섞는 중', p: 0 });
    const mix = await renderMix({ sampleRate: 48000, channels: 2, from: 0, to: dur, onStep: p => onProgress?.({ phase: '소리 섞는 중', p: p * 0.15 }) });
    await asrc.add(mix); asrc.close();
  }
  if (isCancelled?.()) { try { await output.cancel(); } catch {} for (const v of videos.values()) { try { v.input?.dispose?.(); } catch {} } throw Object.assign(new Error('cancel'), { cancelled: true }); }

  // 영상 클립별로 한 방향으로만 프레임을 전진시킴 (다시 디코딩하는 일을 피함)
  const state = new Map();
  for (const [id, v] of videos) state.set(id, { v, next: null, prev: null, it: null });
  const cur = new Map();
  async function frameFor(c, t) {
    const st = state.get(c.id); if (!st || st.v.unsupported) return null;
    const src = Math.max(0, c.in + (t - c.start) * c.speed);
    if (!st.it) { st.it = st.v.sink.canvases(src); st.next = await st.it.next(); st.prev = null; }
    while (st.next && !st.next.done && st.next.value && st.next.value.timestamp <= src) { st.prev = st.next.value; st.next = await st.it.next(); }
    if (!st.prev && st.next && !st.next.done) return st.next.value.canvas;
    if (st.prev && st.prev.timestamp > src + 0.5) { await st.it.return?.(); st.it = null; return frameFor(c, t); } // 뒤로 가야 하면 처음부터
    return st.prev?.canvas || null;
  }
  setFrameSource(c => cur.get(c.id)?.canvas || null);
  flags.hideCaps = hideCaptions;
  S.exporting = true;
  const frames = Math.max(1, Math.ceil(dur * fps));
  const base = asrc ? 0.15 : 0;
  try {
    for (let i = 0; i < frames; i++) {
      if (isCancelled?.()) throw Object.assign(new Error('cancel'), { cancelled: true });
      const t = i / fps;
      for (const c of P.clips) {
        if (c.kind !== 'video' || t < c.start || t >= spanEnd(c)) continue;
        if (trackById(c.track)?.hidden || (hideCaptions && c.cap)) continue;
        const f = await frameFor(c, t);
        if (f) {
          let slot = cur.get(c.id);
          if (!slot) { slot = { canvas: document.createElement('canvas') }; cur.set(c.id, slot); }
          if (slot.canvas.width !== f.width || slot.canvas.height !== f.height) { slot.canvas.width = f.width; slot.canvas.height = f.height; }
          slot.canvas.getContext('2d').drawImage(f, 0, 0);
        } else cur.delete(c.id);
      }
      renderFrame(ctx, W, H, t + 0.0001);
      await vsrc.add(t, 1 / fps);
      if (i % 3 === 0) {
        const el = (performance.now() - t0) / 1000;
        onProgress?.({ phase: '영상 만드는 중', p: base + (1 - base) * 0.98 * (i / frames), frame: i, frames, speed: el > 0.4 ? (i / fps) / el : 0, eta: i > 8 ? el / i * (frames - i) : null, bytes: written });
        if (i % 10 === 0) await new Promise(r => setTimeout(r, 0)); // 화면이 얼지 않게
      }
    }
    vsrc.close();
    onProgress?.({ phase: '파일 마무리 중', p: 0.99 });
    await output.finalize();
  } catch (e) {
    try { await output.cancel(); } catch {}
    throw e;
  } finally {
    setFrameSource(null); flags.hideCaps = false; S.exporting = false;
    for (const st of state.values()) { try { await st.it?.return?.(); } catch {} try { st.v.input?.dispose?.(); } catch {} }
    seek(0);
  }
  const seconds = (performance.now() - t0) / 1000;
  if (writable) return { saved: true, size: written, width: W, height: H, vcodec, seconds };
  return { blob: new Blob([output.target.buffer], { type: container === 'webm' ? 'video/webm' : 'video/mp4' }), size: output.target.buffer.byteLength, width: W, height: H, vcodec, seconds };
}

// 소리만 내보내기 (M4A · WAV · WebM)
export async function exportAudio({ format = 'm4a', onProgress }) {
  const m = await lib();
  const dur = projDur();
  onProgress?.({ phase: '소리 섞는 중', p: 0 });
  const mix = await renderMix({ sampleRate: 48000, channels: 2, from: 0, to: dur, onStep: p => onProgress?.({ phase: '소리 섞는 중', p: p * 0.8 }) });
  const fmt = format === 'wav' ? new m.WavOutputFormat() : format === 'webm' ? new m.WebMOutputFormat() : new m.Mp4OutputFormat({ fastStart: 'in-memory' });
  const codec = format === 'wav' ? 'pcm-s16' : format === 'webm' ? 'opus' : 'aac';
  const output = new m.Output({ format: fmt, target: new m.BufferTarget() });
  const src = new m.AudioBufferSource({ codec, bitrate: m.QUALITY_HIGH });
  output.addAudioTrack(src);
  await output.start(); await src.add(mix); src.close();
  onProgress?.({ phase: '파일 마무리 중', p: 0.95 });
  await output.finalize();
  const type = format === 'wav' ? 'audio/wav' : format === 'webm' ? 'audio/webm' : 'audio/mp4';
  return { blob: new Blob([output.target.buffer], { type }), size: output.target.buffer.byteLength, seconds: dur };
}
