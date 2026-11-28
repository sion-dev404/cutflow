// 빠른 내보내기: 프레임을 하나씩 정확히 계산해서 WebCodecs로 바로 압축 (실시간 녹화 아님)
import { S, projDur, trackById } from './store.js';
import { renderFrame, setFrameSource, setTarget, pause, seek } from './engine.js';
import { renderMix, hasAudio } from './mixdown.js';

let mb = null;
const lib = async () => (mb ||= await import('mediabunny'));

export async function fastSupport() {
  if (!window.VideoEncoder || !window.VideoFrame) return null;
  const m = await lib();
  const out = { mp4: false, webm: false, hevc: false, h264: false, vp9: false, av1: false, aac: false, opus: false };
  try { out.h264 = await m.canEncodeVideo('avc'); } catch {}
  try { out.vp9 = await m.canEncodeVideo('vp9'); } catch {}
  try { out.av1 = await m.canEncodeVideo('av1'); } catch {}
  try { out.aac = await m.canEncodeAudio('aac'); } catch {}
  try { out.opus = await m.canEncodeAudio('opus'); } catch {}
  out.mp4 = out.h264;
  out.webm = out.vp9 || out.av1;
  return out;
}

// 영상 클립마다 소스에서 프레임을 정확한 시각으로 꺼내는 도구
async function openVideos(onStatus) {
  const m = await lib();
  const map = new Map(); // clipId -> {sink, iter, last}
  const clips = S.project.clips.filter(c => c.kind === 'video');
  for (const c of clips) {
    const media = S.media.get(c.mediaId); if (!media) continue;
    try {
      const input = new m.Input({ source: media.blob ? new m.BlobSource(media.blob) : new m.UrlSource(media.url), formats: m.ALL_FORMATS });
      const track = await input.getPrimaryVideoTrack();
      if (!track) continue;
      if (!(await track.canDecode())) { map.set(c.id, { unsupported: true, name: media.name }); continue; }
      map.set(c.id, { sink: new m.CanvasSink(track, { poolSize: 3 }), input, name: media.name });
    } catch (e) { map.set(c.id, { unsupported: true, name: media.name, err: e }); }
  }
  return map;
}

export async function fastExport({ container = 'mp4', height = 1080, fps = 30, quality = 'high', audio = true, onProgress, isCancelled }) {
  const m = await lib();
  const P = S.project;
  const dur = projDur();
  const short = Math.min(P.w, P.h);
  const sc = height / short;
  const W = Math.round(P.w * sc / 2) * 2, H = Math.round(P.h * sc / 2) * 2;
  const sup = await fastSupport();
  const useAudio = audio && hasAudio();

  // 코덱 고르기
  const vOrder = container === 'webm' ? ['vp9', 'av1', 'vp8'] : ['avc', 'hevc', 'vp9', 'av1'];
  const q = { low: m.QUALITY_LOW, medium: m.QUALITY_MEDIUM, high: m.QUALITY_HIGH, veryhigh: m.QUALITY_VERY_HIGH }[quality] || m.QUALITY_HIGH;
  const output = new m.Output({
    format: container === 'webm' ? new m.WebMOutputFormat() : new m.Mp4OutputFormat({ fastStart: 'in-memory' }),
    target: new m.BufferTarget(),
  });
  const supported = output.format.getSupportedVideoCodecs();
  const vcodec = await m.getFirstEncodableVideoCodec(vOrder.filter(c => supported.includes(c)), { width: W, height: H, bitrate: q, frameRate: fps });
  if (!vcodec) throw new Error('이 기기는 ' + W + '×' + H + ' 영상을 만들 수 없어요. 화질을 낮춰 보세요.');

  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d', { alpha: false });
  const vsrc = new m.CanvasSource(cv, { codec: vcodec, bitrate: q, keyFrameInterval: 2 });
  output.addVideoTrack(vsrc, { frameRate: fps });

  let asrc = null, mix = null;
  if (useAudio) {
    const aorder = container === 'webm' ? ['opus', 'vorbis'] : ['aac', 'opus', 'mp3'];
    const acodec = await m.getFirstEncodableAudioCodec(aorder.filter(c => output.format.getSupportedAudioCodecs().includes(c)), { numberOfChannels: 2, sampleRate: 48000 });
    if (acodec) {
      asrc = new m.AudioBufferSource({ codec: acodec, bitrate: m.QUALITY_HIGH });
      output.addAudioTrack(asrc);
    }
  }

  pause();
  const videos = await openVideos();
  const bad = [...videos.values()].filter(v => v.unsupported).map(v => v.name);
  if (bad.length) throw Object.assign(new Error(`이 브라우저에서 읽을 수 없는 영상이 있어요: ${[...new Set(bad)].join(', ')}\n(아이폰 HEVC 영상은 사파리나 최신 크롬에서 열어 보세요.)`), { unsupported: true });

  // 소리를 먼저 섞어서 넣음
  await output.start();
  if (asrc) {
    onProgress?.({ phase: '소리 섞는 중', p: 0 });
    mix = await renderMix({ sampleRate: 48000, channels: 2, from: 0, to: dur, onStep: p => onProgress?.({ phase: '소리 섞는 중', p: p * 0.2 }) });
    await asrc.add(mix);
    asrc.close();
  }

  // 영상 클립별 프레임 공급
  const cur = new Map(); // clipId -> {canvas, at}
  const frames = Math.ceil(dur * fps);
  const t0 = performance.now();
  setTarget(null);
  S.exporting = true;

  // 클립별 이터레이터를 한 방향으로만 전진시켜서 재디코딩을 피함
  const state = new Map();
  for (const [id, v] of videos) state.set(id, { v, next: null, prev: null, it: null, lastReq: -1 });

  async function frameFor(c, t) {
    const st = state.get(c.id); if (!st) return null;
    const src = Math.max(0, c.in + (t - c.start) * c.speed);
    if (!st.it) { st.it = st.v.sink.canvases(src); st.next = await st.it.next(); st.prev = null; }
    // 목표 시각을 지나칠 때까지 전진
    while (st.next && !st.next.done && st.next.value && st.next.value.timestamp <= src) {
      st.prev = st.next.value;
      st.next = await st.it.next();
    }
    if (!st.prev && st.next && !st.next.done) return st.next.value.canvas;
    // 뒤로 돌아가야 하면 (속도 변경·복제 클립 등) 처음부터 다시
    if (st.prev && st.prev.timestamp > src + 0.5) { await st.it.return?.(); st.it = null; return frameFor(c, t); }
    return st.prev?.canvas || null;
  }

  setFrameSource(c => cur.get(c.id)?.canvas || null);
  const w = new Map();
  try {
    for (let i = 0; i < frames; i++) {
      if (isCancelled?.()) throw Object.assign(new Error('cancel'), { cancelled: true });
      const t = i / fps;
      // 이 시각에 보이는 영상 클립들의 프레임 확보
      for (const c of P.clips) {
        if (c.kind !== 'video' || t < c.start || t >= c.start + c.dur) continue;
        const tr = trackById(c.track); if (tr?.hidden) continue;
        const f = await frameFor(c, t);
        if (f) {
          // 디코더가 재사용하는 캔버스라서 복사해 둠
          let slot = cur.get(c.id);
          if (!slot) { slot = { canvas: document.createElement('canvas') }; cur.set(c.id, slot); }
          if (slot.canvas.width !== f.width || slot.canvas.height !== f.height) { slot.canvas.width = f.width; slot.canvas.height = f.height; }
          slot.canvas.getContext('2d').drawImage(f, 0, 0);
        } else cur.delete(c.id);
      }
      renderFrame(ctx, W, H, t + 0.0001);
      await vsrc.add(t, 1 / fps);
      if (i % 4 === 0) {
        const el = (performance.now() - t0) / 1000;
        onProgress?.({ phase: '영상 만드는 중', p: 0.2 + 0.78 * (i / frames), frame: i, frames, speed: el > 0.5 ? (i / fps) / el : 0, eta: i > 10 ? el / i * (frames - i) : null });
        // 화면이 얼어붙지 않게 숨 돌릴 틈
        if (i % 12 === 0) await new Promise(r => setTimeout(r, 0));
      }
    }
    vsrc.close();
    onProgress?.({ phase: '파일 마무리 중', p: 0.99 });
    await output.finalize();
  } catch (e) {
    try { await output.cancel(); } catch {}
    throw e;
  } finally {
    setFrameSource(null); S.exporting = false;
    for (const st of state.values()) { try { await st.it?.return?.(); } catch {} try { st.v.input?.dispose?.(); } catch {} }
    seek(0);
  }
  const buf = output.target.buffer;
  return { blob: new Blob([buf], { type: container === 'webm' ? 'video/webm' : 'video/mp4' }), width: W, height: H, vcodec, seconds: (performance.now() - t0) / 1000 };
}
