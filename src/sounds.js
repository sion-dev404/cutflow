// 저작권 걱정 없는 효과음·배경음악을 기기에서 직접 만들어 냄 (OfflineAudioContext)
const SR = 44100;
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

let noiseBuf = null;
function noise(oc) {
  if (noiseBuf && noiseBuf.sampleRate === oc.sampleRate) {
    const b = oc.createBuffer(1, noiseBuf.length, oc.sampleRate); b.copyToChannel(noiseBuf.getChannelData(0), 0); return b;
  }
  const b = oc.createBuffer(1, oc.sampleRate * 2, oc.sampleRate);
  const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  noiseBuf = b; return b;
}

function env(oc, g, t, a, peak, d, sus = 0.0001, rel = 0) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, sus), t + a + d);
  if (rel) g.gain.exponentialRampToValueAtTime(0.0001, t + a + d + rel);
}

function tone(oc, out, { f, f2, t = 0, dur = 0.3, type = 'sine', vol = 0.4, a = 0.005, detune = 0, lp }) {
  const o = oc.createOscillator(); o.type = type; o.detune.value = detune;
  o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = oc.createGain(); env(oc, g, t, a, vol, dur);
  let node = o;
  if (lp) { const fl = oc.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; o.connect(fl); node = fl; }
  node.connect(g); g.connect(out);
  o.start(t); o.stop(t + a + dur + 0.05);
}

function burst(oc, out, { t = 0, dur = 0.1, vol = 0.4, type = 'highpass', f = 1000, f2, q = 0.7 }) {
  const s = oc.createBufferSource(); s.buffer = noise(oc);
  const fl = oc.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = oc.createGain(); env(oc, g, t, 0.002, vol, dur);
  s.connect(fl); fl.connect(g); g.connect(out);
  s.start(t, Math.random()); s.stop(t + dur + 0.05);
}

const kick = (oc, o, t, v = 0.9) => tone(oc, o, { f: 150, f2: 40, t, dur: 0.18, vol: v });
const snare = (oc, o, t, v = 0.35) => { burst(oc, o, { t, dur: 0.16, vol: v, f: 1500 }); tone(oc, o, { f: 190, f2: 140, t, dur: 0.08, type: 'triangle', vol: v * 0.6 }); };
const hat = (oc, o, t, v = 0.12) => burst(oc, o, { t, dur: 0.035, vol: v, f: 7500 });

export const SFX = [
  { id: 'ding', name: '띵', icon: '🔔', dur: 1.6, build(oc, o) { tone(oc, o, { f: 1318, dur: 1.4, vol: 0.4 }); tone(oc, o, { f: 2637, dur: 0.8, vol: 0.12 }); } },
  { id: 'pop', name: '뽁', icon: '🫧', dur: 0.3, build(oc, o) { tone(oc, o, { f: 900, f2: 180, dur: 0.09, vol: 0.6 }); } },
  { id: 'whoosh', name: '휙', icon: '💨', dur: 0.9, build(oc, o) { burst(oc, o, { dur: 0.25, vol: 0.05, type: 'bandpass', f: 300, f2: 3000, q: 1.5 }); burst(oc, o, { t: 0.2, dur: 0.6, vol: 0.5, type: 'bandpass', f: 3000, f2: 250, q: 1.5 }); } },
  { id: 'click', name: '딸깍', icon: '🖱️', dur: 0.15, build(oc, o) { burst(oc, o, { dur: 0.02, vol: 0.6, f: 3000 }); tone(oc, o, { f: 1800, dur: 0.02, vol: 0.2 }); } },
  { id: 'beep', name: '삐', icon: '📟', dur: 0.4, build(oc, o) { tone(oc, o, { f: 880, dur: 0.3, type: 'square', vol: 0.15 }); } },
  { id: 'coin', name: '코인', icon: '🪙', dur: 0.6, build(oc, o) { tone(oc, o, { f: 988, dur: 0.08, type: 'square', vol: 0.18 }); tone(oc, o, { f: 1319, t: 0.08, dur: 0.45, type: 'square', vol: 0.18 }); } },
  { id: 'laser', name: '레이저', icon: '🔫', dur: 0.4, build(oc, o) { tone(oc, o, { f: 1600, f2: 120, dur: 0.3, type: 'sawtooth', vol: 0.2 }); } },
  { id: 'success', name: '성공', icon: '🎉', dur: 1.4, build(oc, o) { [72, 76, 79, 84].forEach((n, i) => tone(oc, o, { f: mtof(n), t: i * 0.1, dur: i === 3 ? 0.9 : 0.2, type: 'triangle', vol: 0.35 })); } },
  { id: 'fail', name: '실패', icon: '😢', dur: 1.3, build(oc, o) { [[67, 0], [66, 0.28], [65, 0.56]].forEach(([n, t]) => tone(oc, o, { f: mtof(n), f2: mtof(n - 1), t, dur: 0.26, type: 'sawtooth', vol: 0.15, lp: 1800 })); tone(oc, o, { f: mtof(64), f2: mtof(60), t: 0.84, dur: 0.4, type: 'sawtooth', vol: 0.15, lp: 1800 }); } },
  { id: 'drumroll', name: '두구두구', icon: '🥁', dur: 2.6, build(oc, o) { for (let t = 0; t < 2; t += 0.045) snare(oc, o, t, 0.08 + t * 0.07); kick(oc, o, 2.05); burst(oc, o, { t: 2.05, dur: 0.5, vol: 0.4, f: 4000 }); } },
  { id: 'heart', name: '심장 박동', icon: '💓', dur: 2.2, build(oc, o) { [0, 0.25, 1.1, 1.35].forEach(t => tone(oc, o, { f: 70, f2: 40, t, dur: 0.2, vol: 0.9 })); } },
  { id: 'boing', name: '띠용', icon: '🌀', dur: 0.8, build(oc, o) {
    const os = oc.createOscillator(); os.frequency.setValueAtTime(180, 0); os.frequency.exponentialRampToValueAtTime(520, 0.6);
    const lfo = oc.createOscillator(); lfo.frequency.value = 22; const lg = oc.createGain(); lg.gain.value = 40; lfo.connect(lg); lg.connect(os.frequency);
    const g = oc.createGain(); env(oc, g, 0, 0.01, 0.45, 0.65); os.connect(g); g.connect(o); os.start(0); lfo.start(0); os.stop(0.75); lfo.stop(0.75);
  } },
  { id: 'shutter', name: '찰칵', icon: '📸', dur: 0.4, build(oc, o) { burst(oc, o, { dur: 0.03, vol: 0.7, f: 2000 }); burst(oc, o, { t: 0.09, dur: 0.05, vol: 0.5, f: 1200 }); } },
  { id: 'typing', name: '타자 소리', icon: '⌨️', dur: 2.2, build(oc, o) { const r = rng(7); for (let t = 0; t < 2; t += 0.08 + r() * 0.1) burst(oc, o, { t, dur: 0.02, vol: 0.35 + r() * 0.2, type: 'bandpass', f: 2500 + r() * 1500, q: 2 }); } },
  { id: 'alarm', name: '경보', icon: '🚨', dur: 2.1, build(oc, o) { for (let i = 0; i < 8; i++) tone(oc, o, { f: i % 2 ? 660 : 880, t: i * 0.25, dur: 0.22, type: 'square', vol: 0.12 }); } },
  { id: 'magic', name: '반짝', icon: '✨', dur: 1.6, build(oc, o) { const r = rng(3); for (let i = 0; i < 14; i++) tone(oc, o, { f: mtof(84 + Math.floor(r() * 12)), t: i * 0.06, dur: 0.6, vol: 0.12 }); } },
  { id: 'kick', name: '쿵', icon: '💥', dur: 0.6, build(oc, o) { kick(oc, o, 0, 1); burst(oc, o, { dur: 0.3, vol: 0.2, type: 'lowpass', f: 400 }); } },
  { id: 'clap', name: '짝', icon: '👏', dur: 0.4, build(oc, o) { [0, 0.012, 0.025].forEach(t => burst(oc, o, { t, dur: 0.12, vol: 0.4, type: 'bandpass', f: 1300, q: 1 })); } },
  { id: 'rise', name: '상승음', icon: '📈', dur: 2.2, build(oc, o) { tone(oc, o, { f: 200, f2: 1600, dur: 2, type: 'sawtooth', vol: 0.12, a: 1.5, lp: 3000 }); burst(oc, o, { dur: 2, vol: 0.1, type: 'bandpass', f: 400, f2: 6000, q: 2 }); } },
  { id: 'notify', name: '알림', icon: '📱', dur: 0.8, build(oc, o) { tone(oc, o, { f: mtof(83), dur: 0.15, vol: 0.3 }); tone(oc, o, { f: mtof(88), t: 0.14, dur: 0.5, vol: 0.3 }); } },
];

// 배경음악: 간단한 시퀀서
const PROG = {
  pop: [[60, 64, 67], [67, 71, 74], [69, 72, 76], [65, 69, 72]],
  lofi: [[62, 65, 69, 72], [67, 71, 74, 77], [60, 64, 67, 71], [57, 60, 64, 67]],
  ambient: [[60, 67, 72, 76], [57, 64, 69, 72], [53, 60, 65, 69], [55, 62, 67, 71]],
  chip: [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]],
  tense: [[57, 60, 64], [57, 60, 64], [58, 62, 65], [56, 59, 64]],
  epic: [[50, 57, 62, 65], [46, 53, 58, 62], [48, 55, 60, 64], [45, 52, 57, 61]],
  happy: [[65, 69, 72], [70, 74, 77], [72, 76, 79], [65, 69, 72]],
  jazz: [[62, 65, 69, 72], [67, 71, 74, 77], [60, 64, 67, 71], [60, 64, 67, 71]],
};

function pad(oc, out, notes, t, dur, vol, type = 'sawtooth', cutoff = 1200) {
  const fl = oc.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = cutoff;
  const g = oc.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.6, dur / 3));
  g.gain.setValueAtTime(vol, t + dur - 0.3); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  fl.connect(g); g.connect(out);
  for (const n of notes) for (const d of [-7, 7]) {
    const o = oc.createOscillator(); o.type = type; o.frequency.value = mtof(n); o.detune.value = d;
    o.connect(fl); o.start(t); o.stop(t + dur + 0.05);
  }
}

function song(oc, out, style, total) {
  const cfg = {
    pop: { bpm: 118 }, lofi: { bpm: 78 }, ambient: { bpm: 60 }, chip: { bpm: 140 },
    tense: { bpm: 96 }, epic: { bpm: 90 }, happy: { bpm: 128 }, jazz: { bpm: 100 },
  }[style];
  const beat = 60 / cfg.bpm, bar = beat * 4;
  const prog = PROG[style];
  const r = rng(style.length * 97 + 11);
  const master = oc.createGain(); master.gain.value = 0.8; master.connect(out);
  // 잔향 대신 짧은 딜레이
  const dl = oc.createDelay(1); dl.delayTime.value = beat * 0.75; const fb = oc.createGain(); fb.gain.value = 0.25;
  const wet = oc.createGain(); wet.gain.value = 0.3; dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(master);
  const bus = oc.createGain(); bus.connect(master); bus.connect(dl);
  const bars = Math.ceil(total / bar);
  const scale = [0, 2, 4, 7, 9];
  for (let b = 0; b < bars; b++) {
    const t = b * bar, ch = prog[b % prog.length], root = ch[0];
    const fadeOut = t + bar > total - bar;
    const v = fadeOut ? 0.5 : 1;
    switch (style) {
      case 'pop': case 'happy':
        pad(oc, bus, ch, t, bar, 0.035 * v, 'sawtooth', 1800);
        for (let i = 0; i < 4; i++) { kick(oc, master, t + i * beat, (i % 2 ? 0.6 : 0.85) * v); if (i % 2) snare(oc, master, t + i * beat, 0.25 * v); }
        for (let i = 0; i < 8; i++) hat(oc, master, t + i * beat / 2, (i % 2 ? 0.08 : 0.12) * v);
        for (let i = 0; i < 4; i++) tone(oc, master, { f: mtof(root - 24), t: t + i * beat, dur: beat * 0.8, type: 'triangle', vol: 0.3 * v });
        for (let i = 0; i < 8; i++) if (r() > 0.35) tone(oc, bus, { f: mtof(ch[Math.floor(r() * ch.length)] + 12), t: t + i * beat / 2, dur: 0.25, type: style === 'happy' ? 'square' : 'triangle', vol: (style === 'happy' ? 0.05 : 0.12) * v, lp: 3000 });
        break;
      case 'lofi': case 'jazz':
        pad(oc, bus, ch, t, bar, 0.03 * v, 'triangle', 900);
        for (let i = 0; i < 4; i++) {
          if (i === 0 || i === 2.5) kick(oc, master, t + i * beat, 0.7 * v);
          if (i % 2) snare(oc, master, t + i * beat, 0.12 * v);
          hat(oc, master, t + i * beat, 0.06 * v); hat(oc, master, t + i * beat + beat * 0.66, 0.04 * v);
        }
        kick(oc, master, t + 2.5 * beat, 0.5 * v);
        for (let i = 0; i < 4; i++) tone(oc, master, { f: mtof(root - 24 + (style === 'jazz' ? [0, 4, 7, 9][i] : 0)), t: t + i * beat, dur: beat * 0.9, type: 'sine', vol: 0.35 * v });
        for (let i = 0; i < 4; i++) if (r() > 0.4) tone(oc, bus, { f: mtof(root + 12 + scale[Math.floor(r() * 5)]), t: t + i * beat + (r() > 0.5 ? beat / 2 : 0), dur: 0.5, type: 'sine', vol: 0.1 * v });
        break;
      case 'ambient':
        pad(oc, bus, ch, t, bar + 0.4, 0.045 * v, 'triangle', 1400);
        for (let i = 0; i < 3; i++) tone(oc, bus, { f: mtof(ch[Math.floor(r() * ch.length)] + 12), t: t + r() * bar, dur: 1.8, vol: 0.06 * v, a: 0.4 });
        break;
      case 'chip':
        for (let i = 0; i < 4; i++) { kick(oc, master, t + i * beat, 0.5 * v); if (i % 2) burst(oc, master, { t: t + i * beat, dur: 0.08, vol: 0.2 * v, f: 2000 }); }
        for (let i = 0; i < 8; i++) tone(oc, master, { f: mtof(root - 12 + (i % 2 ? 12 : 0)), t: t + i * beat / 2, dur: beat / 2 * 0.8, type: 'triangle', vol: 0.25 * v });
        for (let i = 0; i < 8; i++) if (r() > 0.25) tone(oc, bus, { f: mtof(root + 12 + scale[Math.floor(r() * 5)] + (r() > 0.7 ? 12 : 0)), t: t + i * beat / 2, dur: beat / 2 * 0.7, type: 'square', vol: 0.06 * v });
        break;
      case 'tense':
        pad(oc, bus, [root - 12], t, bar, 0.05 * v, 'sawtooth', 500);
        for (let i = 0; i < 8; i++) tone(oc, bus, { f: mtof(ch[i % 3] + (i % 4 === 3 ? 12 : 0)), t: t + i * beat / 2, dur: beat / 2 * 0.6, type: 'sawtooth', vol: 0.05 * v, lp: 1500 });
        kick(oc, master, t, 0.7 * v); kick(oc, master, t + beat * 2.5, 0.5 * v);
        for (let i = 0; i < 4; i++) hat(oc, master, t + i * beat + beat / 2, 0.05 * v);
        break;
      case 'epic':
        pad(oc, bus, ch, t, bar, 0.045 * v, 'sawtooth', 1600);
        pad(oc, bus, [root - 12], t, bar, 0.05 * v, 'sawtooth', 400);
        [0, 1.5, 2, 3, 3.5].forEach(i => tone(oc, master, { f: 90, f2: 50, t: t + i * beat, dur: 0.35, vol: 0.7 * v }));
        if (b % 2 === 1) burst(oc, master, { t: t + bar - 0.01, dur: 0.9, vol: 0.12 * v, f: 5000 });
        break;
    }
  }
}

export const BGM = [
  { id: 'pop', name: '산뜻한 팝', icon: '🎈', desc: '밝고 경쾌한 브이로그' },
  { id: 'happy', name: '신나는 하루', icon: '🌞', desc: '빠르고 즐거운 분위기' },
  { id: 'lofi', name: '로파이 칠', icon: '☕', desc: '공부·카페 감성' },
  { id: 'jazz', name: '살랑 재즈', icon: '🎷', desc: '부드러운 재즈 느낌' },
  { id: 'ambient', name: '잔잔한 공간', icon: '🌙', desc: '차분한 배경' },
  { id: 'chip', name: '8비트 게임', icon: '👾', desc: '레트로 게임 음악' },
  { id: 'tense', name: '긴장감', icon: '🕵️', desc: '미스터리·스릴러' },
  { id: 'epic', name: '웅장한 예고편', icon: '🎬', desc: '시네마틱 분위기' },
];

export function wavBlob(buf) {
  const ch = buf.numberOfChannels, len = buf.length, bytes = 44 + len * ch * 2;
  const ab = new ArrayBuffer(bytes), v = new DataView(ab);
  const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, bytes - 8, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true); v.setUint32(24, buf.sampleRate, true);
  v.setUint32(28, buf.sampleRate * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true);
  w(36, 'data'); v.setUint32(40, len * ch * 2, true);
  const chans = [...Array(ch)].map((_, i) => buf.getChannelData(i));
  let o = 44;
  for (let i = 0; i < len; i++) for (let c = 0; c < ch; c++) { const s = Math.max(-1, Math.min(1, chans[c][i])); v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); o += 2; }
  return new Blob([ab], { type: 'audio/wav' });
}

export async function renderOffline(dur, build) {
  const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const oc = new AC(2, Math.ceil(SR * dur), SR);
  const comp = oc.createDynamicsCompressor(); comp.connect(oc.destination);
  build(oc, comp);
  const buf = await new Promise((res, rej) => {
    oc.oncomplete = e => res(e.renderedBuffer);
    const p = oc.startRendering();
    if (p && p.then) p.then(res, rej);
  });
  return wavBlob(buf);
}

export const makeSfx = s => renderOffline(s.dur, (oc, o) => s.build(oc, o));
export const makeBgm = (b, dur = 30) => renderOffline(dur, (oc, o) => song(oc, o, b.id, dur));

export const prim = { tone, burst, kick, snare, hat, pad, mtof, rng };
