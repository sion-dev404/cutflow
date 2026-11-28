// 여러 곳에서 함께 쓰는 편집 동작
import { S, commit, makeClip, placeClip, selClip, select, splitClip, clipsOn, isFree, trackById, addTrack, clipById, emit } from './store.js';
import { seek } from './engine.js';
import { toast, uid } from './ui.js';

export function addMediaClip(m, opt = {}) {
  const P = S.project;
  const kind = m.type;
  const c = makeClip(kind, { mediaId: m.id, name: m.name, dur: kind === 'image' ? 5 : m.duration });
  if (kind === 'video' || kind === 'image') {
    // 화면 비율이 거의 같으면 꽉 채우기
    const ar = m.w / m.h, par = P.w / P.h;
    c.fit = Math.abs(ar - par) / par < 0.08 ? 'cover' : 'contain';
  }
  const mode = opt.mode || (kind === 'audio' ? 'free' : (opt.track ? 'free' : 'append'));
  placeClip(c, { ...opt, mode, time: opt.time ?? (kind === 'audio' ? S.time : undefined) });
  if (kind === 'audio' && m.kind === 'bgm') { c.fadeIn = 1; c.fadeOut = 2; c.volume = 0.6; }
  select(c.id);
  commit();
  return c;
}

export function addElement(kind, extra = {}, opt = {}) {
  const c = makeClip(kind, extra);
  placeClip(c, { mode: kind === 'color' ? 'bottom' : 'overlay', ...opt });
  select(c.id);
  commit();
  return c;
}

export function deleteSel(ripple = false) {
  const c = selClip(); if (!c) return;
  const P = S.project;
  P.clips = P.clips.filter(x => x.id !== c.id);
  if (ripple) for (const x of P.clips) if (x.track === c.track && x.start >= c.start + c.dur - 1e-4) x.start -= c.dur;
  select(null);
  commit();
}

export function duplicateSel() {
  const c = selClip(); if (!c) return;
  const d = JSON.parse(JSON.stringify(c)); d.id = uid();
  d.start = c.start + c.dur;
  if (!isFree(c.track, d.start, d.dur)) { d.track = null; placeClip(d, { mode: 'free', time: d.start }); }
  else S.project.clips.push(d);
  select(d.id); commit();
}

export function splitSel() {
  let c = selClip();
  if (!c || S.time <= c.start || S.time >= c.start + c.dur) {
    // 선택이 없으면 재생 헤드 아래의 클립을 자름
    c = S.project.clips.find(x => S.time > x.start + 0.05 && S.time < x.start + x.dur - 0.05 && !trackById(x.track)?.locked);
  }
  if (!c) { toast('자를 클립 위로 재생 헤드를 옮겨 주세요.'); return; }
  const b = splitClip(c);
  if (b) { select(b.id); commit(); }
}

export function copySel() { const c = selClip(); if (c) { S.clipboard = JSON.stringify(c); toast('복사했어요'); } }
export function paste() {
  if (!S.clipboard) return;
  const c = JSON.parse(S.clipboard); c.id = uid();
  const tr = c.track; c.track = null;
  placeClip(c, { track: tr, time: S.time, mode: c.kind === 'audio' ? 'free' : 'overlay' });
  select(c.id); commit();
}

export function detachAudio() {
  const c = selClip(); if (!c || c.kind !== 'video') return;
  const m = S.media.get(c.mediaId);
  const a = makeClip('audio', { mediaId: c.mediaId, name: (m?.name || '영상') + ' 소리', start: c.start, dur: c.dur, in: c.in, speed: c.speed, volume: c.volume, fadeIn: c.fadeIn, fadeOut: c.fadeOut });
  placeClip(a, { mode: 'free', time: c.start });
  c.muted = true;
  commit(); emit('select');
  toast('소리를 오디오 트랙으로 분리했어요');
}

export function closeGaps(tid) {
  let t = 0;
  for (const c of clipsOn(tid)) { c.start = t; t += c.dur; }
  commit();
}

export function moveLayer(dir) {
  const c = selClip(); if (!c) return;
  const P = S.project;
  const tracks = P.tracks.filter(t => t.kind === (c.kind === 'audio' ? 'audio' : 'visual'));
  let i = tracks.findIndex(t => t.id === c.track) + dir;
  while (i >= 0 && i < tracks.length) {
    if (isFree(tracks[i].id, c.start, c.dur, c.id)) { c.track = tracks[i].id; commit(); return; }
    i += dir;
  }
  const nt = addTrack(c.kind === 'audio' ? 'audio' : 'visual', dir < 0 ? 'top' : 'bottom');
  c.track = nt.id; commit();
}

export function stepFrame(n) { seek(S.time + n / 30); }
export { clipById };
