// 타임라인: 트랙, 클립 끌기·자르기, 눈금자, 재생 헤드
import { S, on, emit, commit, select, trackById, projDur, overlaps, mediaDur, isAV, clipById, addTrack, clipsOn } from './store.js';
import { seek, pause } from './engine.js';
import { h, clamp, fmtTime, confirmBox, toast } from './ui.js';
import { splitSel, deleteSel, duplicateSel, addMediaClip, closeGaps } from './actions.js';
import { dropPreset } from './library.js';
import { icon } from './icons.js';
import { undo, redo } from './store.js';

const KIND_ICON = { video: 'video', image: 'image', audio: 'audio', text: 'text', sticker: 'sticker', shape: 'shape', color: 'bg', icon: 'sticker', overlay: 'overlay' };
let root, scroller, inner, ruler, rows, playhead, headW = 150;

export function initTimeline(el) {
  root = el;
  const zoomInp = h('input', { type: 'range', min: 5, max: 400, value: S.zoom, class: 'zoom', title: '확대/축소', oninput: e => setZoom(+e.target.value, true) });
  const B = (ic, title, f, cls = '') => h('button', { class: 'tbtn ' + cls, title, onclick: f }, icon(ic, 19));
  const tb = h('div', { class: 'tl-toolbar' },
    B('undo', '되돌리기 (Ctrl+Z)', undo), B('redo', '다시 하기 (Ctrl+Y)', redo), h('div', { class: 'sep' }),
    B('split', '자르기 (S)', splitSel), B('trash', '삭제 (Delete)', () => deleteSel(false)), B('ripple', '삭제하고 빈자리 당기기 (Shift+Delete)', () => deleteSel(true)),
    B('copy', '복제 (Ctrl+D)', duplicateSel), h('div', { class: 'sep' }),
    B('addVideo', '영상 트랙 추가', () => { addTrack('visual', 'top'); commit(); }), B('addAudio', '오디오 트랙 추가', () => { addTrack('audio'); commit(); }),
    h('button', { class: 'tbtn toggle' + (S.snap ? ' on' : ''), title: '자석 (클립끼리 달라붙기)', onclick: e => { S.snap = !S.snap; e.currentTarget.classList.toggle('on', S.snap); } }, icon('magnet', 19)),
    h('div', { class: 'grow' }),
    B('zoomOut', '축소', () => setZoom(S.zoom / 1.4)), zoomInp, B('zoomIn', '확대', () => setZoom(S.zoom * 1.4)), B('fit', '전체 보기', fitZoom),
  );
  scroller = h('div', { class: 'tl-scroll' });
  inner = h('div', { class: 'tl-inner' });
  ruler = h('div', { class: 'tl-ruler' });
  const rulerRow = h('div', { class: 'tl-ruler-row' }, h('div', { class: 'tl-corner' }, h('span', { class: 'tl-time' }, '0:00.0')), ruler);
  rows = h('div', { class: 'tl-rows' });
  playhead = h('div', { class: 'tl-playhead' }, h('div', { class: 'knob' }));
  inner.append(rulerRow, rows, playhead);
  scroller.append(inner);
  root.append(tb, scroller);

  ruler.addEventListener('pointerdown', scrub);
  playhead.querySelector('.knob').addEventListener('pointerdown', scrub);
  scroller.addEventListener('wheel', e => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      setZoom(S.zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
    } else if (!e.shiftKey && Math.abs(e.deltaY) > Math.abs(e.deltaX) && rows.scrollHeight <= scroller.clientHeight) {
      scroller.scrollLeft += e.deltaY; e.preventDefault();
    }
  }, { passive: false });
  // 두 손가락 확대
  let pinch = null;
  scroller.addEventListener('touchstart', e => { if (e.touches.length === 2) pinch = { d: dist(e.touches), z: S.zoom }; }, { passive: true });
  scroller.addEventListener('touchmove', e => { if (pinch && e.touches.length === 2) setZoom(pinch.z * dist(e.touches) / pinch.d); }, { passive: true });
  scroller.addEventListener('touchend', () => (pinch = null));

  on('change', render); on('select', markSel); on('media', render); on('time', updatePlayhead);
  window.addEventListener('resize', () => { headW = innerWidth <= 600 ? 52 : innerWidth < 1100 ? 120 : 150; render(); });
  headW = innerWidth <= 600 ? 52 : innerWidth < 1100 ? 120 : 150;
  root.zoomInp = zoomInp;
  render();
}
const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);

function setZoom(z, fromSlider) {
  const old = S.zoom;
  S.zoom = clamp(z, 5, 400);
  if (!fromSlider) root.zoomInp.value = S.zoom;
  // 재생 헤드를 기준으로 확대
  const px = S.time * old - scroller.scrollLeft;
  render();
  scroller.scrollLeft = S.time * S.zoom - px;
}
export function fitZoom() {
  const d = Math.max(5, projDur());
  setZoom((scroller.clientWidth - headW - 30) / d);
  scroller.scrollLeft = 0;
}

function timeAt(clientX) {
  const r = rows.getBoundingClientRect();
  return Math.max(0, (clientX - r.left - headW) / S.zoom);
}

function scrub(e) {
  e.preventDefault();
  pause();
  const move = ev => seek(timeAt(ev.clientX));
  move(e);
  const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
  addEventListener('pointermove', move); addEventListener('pointerup', up);
}

function updatePlayhead() {
  if (!playhead) return;
  playhead.style.transform = `translateX(${headW + S.time * S.zoom}px)`;
  root.querySelector('.tl-time').textContent = fmtTime(S.time);
  if (S.playing) {
    const x = headW + S.time * S.zoom;
    if (x > scroller.scrollLeft + scroller.clientWidth - 40) scroller.scrollLeft = x - headW - 40;
  }
}

function rulerStep() {
  const steps = [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
  return steps.find(s => s * S.zoom >= 70) || 600;
}

export function render() {
  const P = S.project; if (!P || !rows) return;
  const dur = Math.max(projDur() + 20, (scroller.clientWidth - headW) / S.zoom + 5);
  const width = headW + dur * S.zoom;
  inner.style.width = width + 'px';
  inner.style.setProperty('--head', headW + 'px');
  // 눈금자
  const step = rulerStep();
  ruler.innerHTML = '';
  ruler.style.backgroundSize = `${(step * S.zoom) / 5}px 7px`;
  for (let t = 0; t <= dur; t += step) {
    ruler.append(h('span', { class: 'tick', style: { left: t * S.zoom + 'px' } }, fmtTime(t, step < 1)));
  }
  // 트랙
  rows.innerHTML = '';
  for (const tr of P.tracks) {
    const lane = h('div', { class: 'tl-lane', 'data-track': tr.id });
    lane.addEventListener('pointerdown', e => {
      if (e.target !== lane) return;
      select(null); pause(); seek(timeAt(e.clientX));
    });
    lane.addEventListener('dragover', e => { e.preventDefault(); lane.classList.add('drop'); });
    lane.addEventListener('dragleave', () => lane.classList.remove('drop'));
    lane.addEventListener('drop', e => {
      e.preventDefault(); lane.classList.remove('drop');
      const time = timeAt(e.clientX);
      const raw = e.dataTransfer.getData('text/cutflow');
      if (raw) {
        const d = JSON.parse(raw);
        if (d.type === 'media') { const m = S.media.get(d.id); if (m) addMediaClip(m, { track: tr.id, time, mode: 'free' }); }
        else dropPreset(d, { track: tr.id, time, mode: 'free' });
      }
    });
    for (const c of P.clips.filter(c => c.track === tr.id)) lane.append(clipEl(c, tr));
    const head = h('div', { class: 'tl-head' + (tr.main ? ' main' : '') },
      h('span', { class: 'tname', title: tr.name }, icon(tr.kind === 'audio' ? 'audio' : tr.main ? 'video' : 'media', 15), h('b', {}, tr.name)),
      h('div', { class: 'tbtns' },
        h('button', { class: 'mini' + (tr.muted ? ' off' : ''), title: tr.muted ? '소리 켜기' : '음소거', onclick: () => { tr.muted = !tr.muted; commit(); } }, icon(tr.muted ? 'mute' : 'volume', 15)),
        tr.kind === 'visual' ? h('button', { class: 'mini' + (tr.hidden ? ' off' : ''), title: tr.hidden ? '보이기' : '숨기기', onclick: () => { tr.hidden = !tr.hidden; commit(); } }, icon(tr.hidden ? 'eyeOff' : 'eye', 15)) : null,
        h('button', { class: 'mini' + (tr.locked ? ' off' : ''), title: tr.locked ? '잠금 풀기' : '잠그기', onclick: () => { tr.locked = !tr.locked; commit(); } }, icon(tr.locked ? 'lock' : 'unlock', 15)),
        h('button', { class: 'mini', title: '빈틈 없애기', onclick: () => closeGaps(tr.id) }, icon('gap', 15)),
        h('button', { class: 'mini', title: '트랙 삭제', onclick: () => removeTrack(tr) }, icon('close', 15)),
      ));
    rows.append(h('div', { class: 'tl-row ' + tr.kind + (tr.locked ? ' locked' : '') }, head, lane));
  }
  rows.append(h('div', { class: 'tl-row hint' }, h('div', { class: 'tl-head' }), h('div', { class: 'tl-lane empty' },
    P.clips.length ? '' : '왼쪽에서 미디어·텍스트·스티커를 추가하거나 여기로 끌어다 놓으세요')));
  updatePlayhead();
}

async function removeTrack(tr) {
  const P = S.project;
  const n = P.clips.filter(c => c.track === tr.id).length;
  if (n && !(await confirmBox('트랙 삭제', `이 트랙의 클립 ${n}개도 함께 지워져요. 계속할까요?`, '삭제'))) return;
  P.clips = P.clips.filter(c => c.track !== tr.id);
  P.tracks = P.tracks.filter(t => t !== tr);
  if (S.sel && !clipById(S.sel)) select(null);
  commit();
}

function clipLabel(c) {
  if (c.kind === 'text') return c.text.content.split('\n')[0] || '텍스트';
  if (c.kind === 'sticker') return c.sticker.emoji + ' 이모지';
  if (c.kind === 'icon') return c.name || '스티커';
  if (c.kind === 'shape') return '도형';
  if (c.kind === 'overlay') return c.name || '오버레이';
  if (c.kind === 'color') return '배경';
  return c.name || S.media.get(c.mediaId)?.name || c.kind;
}

function clipEl(c, tr) {
  const m = S.media.get(c.mediaId);
  const el = h('div', {
    class: `clip k-${c.kind}` + (S.sel === c.id ? ' sel' : '') + (c.muted ? ' muted' : ''),
    'data-id': c.id,
    style: { left: c.start * S.zoom + 'px', width: Math.max(4, c.dur * S.zoom) + 'px' },
  },
    h('div', { class: 'hdl l' }), h('div', { class: 'hdl r' }),
    c.trans ? h('div', { class: 'trbadge', title: '전환 효과' }, icon('transition', 12)) : null,
    h('div', { class: 'lbl' }, icon(KIND_ICON[c.kind] || 'media', 13), clipLabel(c), c.speed !== 1 ? h('em', {}, ` ${c.speed}×`) : null),
  );
  if (c.kind === 'video' && m?.thumbs) { el.style.backgroundImage = `url(${m.thumbs})`; el.classList.add('thumbs'); }
  if (c.kind === 'image' && m?.thumbs) { el.style.backgroundImage = `url(${m.thumbs})`; el.classList.add('thumbs'); }
  if (isAV(c) && m?.wave) {
    const full = (m.duration / c.speed) * S.zoom;
    el.append(h('div', { class: 'wave', style: { backgroundImage: `url(${m.wave})`, backgroundSize: `${full}px 100%`, backgroundPosition: `${-(c.in / c.speed) * S.zoom}px 0` } }));
  }
  if (c.kind === 'color') el.style.background = c.bg.type === 'solid' ? c.bg.c1 : `linear-gradient(90deg, ${c.bg.c1}, ${c.bg.c2})`;
  if (c.fadeIn > 0) el.append(h('div', { class: 'fade in', style: { width: c.fadeIn * S.zoom + 'px' } }));
  if (c.fadeOut > 0) el.append(h('div', { class: 'fade out', style: { width: c.fadeOut * S.zoom + 'px' } }));
  el.addEventListener('pointerdown', e => clipDown(e, c, el));
  el.addEventListener('dblclick', () => emit('focusInspector'));
  return el;
}

function markSel() {
  rows?.querySelectorAll('.clip').forEach(e => e.classList.toggle('sel', e.dataset.id === S.sel));
}

function snapTargets(ignoreId) {
  const out = [0, S.time];
  for (const c of S.project.clips) if (c.id !== ignoreId) out.push(c.start, c.start + c.dur);
  return out;
}
function snapTo(t, targets) {
  if (!S.snap) return { t, d: Infinity };
  let best = t, bd = 10 / S.zoom;
  for (const x of targets) { const d = Math.abs(x - t); if (d < bd) { bd = d; best = x; } }
  return { t: best, d: bd, hit: best !== t || bd === 0 };
}

function clipDown(e, c, el) {
  if (e.button > 0) return;
  e.stopPropagation();
  const tr = trackById(c.track);
  select(c.id);
  if (tr?.locked) { toast('잠긴 트랙이에요. 자물쇠를 눌러 잠금을 풀어 주세요.'); return; }
  const mode = e.target.classList.contains('hdl') ? (e.target.classList.contains('l') ? 'trimL' : 'trimR') : 'move';
  const x0 = e.clientX, y0 = e.clientY;
  const o = { start: c.start, dur: c.dur, in: c.in, track: c.track };
  const targets = snapTargets(c.id);
  const neighbors = clipsOn(c.track).filter(x => x.id !== c.id);
  const prevEnd = Math.max(0, ...neighbors.filter(x => x.start + x.dur <= o.start + 1e-4).map(x => x.start + x.dur));
  const nextStart = Math.min(Infinity, ...neighbors.filter(x => x.start >= o.start + o.dur - 1e-4).map(x => x.start));
  const mdur = mediaDur(c);
  let moved = false;
  const move = ev => {
    const dx = ev.clientX - x0, dy = ev.clientY - y0;
    if (!moved && Math.hypot(dx, dy) < 4) return;
    moved = true;
    const dt = dx / S.zoom;
    if (mode === 'move') {
      let ns = Math.max(0, o.start + dt);
      const a = snapTo(ns, targets), b = snapTo(ns + c.dur, targets);
      if (a.hit && a.d <= b.d) ns = a.t; else if (b.hit) ns = b.t - c.dur;
      c.start = Math.max(0, ns);
      // 트랙 바꾸기
      const under = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.tl-lane');
      const tid = under?.dataset.track;
      const tt = tid && trackById(tid);
      if (tt && !tt.locked && tt.kind === (c.kind === 'audio' ? 'audio' : 'visual') && tt.id !== c.track) {
        c.track = tt.id; under.append(el);
      }
      el.classList.toggle('bad', overlaps(c.track, c.start, c.start + c.dur, c.id));
    } else if (mode === 'trimL') {
      let ns = o.start + dt;
      const sn = snapTo(ns, targets); if (sn.hit) ns = sn.t;
      let lo = prevEnd;
      if (isAV(c)) lo = Math.max(lo, o.start - o.in / c.speed);
      ns = clamp(ns, Math.max(0, lo), o.start + o.dur - 0.1);
      c.start = ns; c.dur = o.dur - (ns - o.start);
      c.in = Math.max(0, o.in + (ns - o.start) * c.speed);
    } else {
      let ne = o.start + o.dur + dt;
      const sn = snapTo(ne, targets); if (sn.hit) ne = sn.t;
      let hi = nextStart;
      if (isAV(c)) hi = Math.min(hi, o.start + (mdur - o.in) / c.speed);
      ne = clamp(ne, o.start + 0.1, hi);
      c.dur = ne - o.start;
    }
    el.style.left = c.start * S.zoom + 'px';
    el.style.width = Math.max(4, c.dur * S.zoom) + 'px';
    const wv = el.querySelector('.wave');
    if (wv) wv.style.backgroundPosition = `${-(c.in / c.speed) * S.zoom}px 0`;
    emit('livechange');
  };
  const up = () => {
    removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
    if (!moved) return;
    if (overlaps(c.track, c.start, c.start + c.dur, c.id)) {
      // 겹치면 바로 뒤 빈자리로, 그래도 안 되면 원래 자리로
      const others = clipsOn(c.track).filter(x => x.id !== c.id);
      const hit = others.find(x => c.start < x.start + x.dur && c.start + c.dur > x.start);
      const alt = hit ? hit.start + hit.dur : null;
      if (alt != null && !overlaps(c.track, alt, alt + c.dur, c.id)) c.start = alt;
      else { Object.assign(c, o); toast('다른 클립과 겹쳐서 원래 자리로 돌려놨어요'); }
    }
    commit();
  };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
