import { S, commit, projDur } from './store.js';
import { addElement } from './actions.js';
import { auth, loggedIn } from './cloud.js';
import { h, modal, toast, download } from './ui.js';
import { parseSubtitles, subtitlesToSrt, subtitlesToVtt } from './subtitles.js';

const textItems = () => S.project.clips.filter(c => c.kind === 'text').sort((a, b) => a.start - b.start)
  .map(c => ({ start: c.start, end: c.start + c.dur, text: c.text?.content || '' })).filter(x => x.text);

function addItems(items) {
  for (const x of items) addElement('text', { start: x.start, dur: Math.max(.1, x.end - x.start), text: { content: x.text, size: 64, bg: true } }, { time: x.start });
  toast(`${items.length}개의 자막을 타임라인에 넣었어요`);
}

async function importFile(file) {
  const items = parseSubtitles(await file.text());
  if (!items.length) throw new Error('SRT 또는 VTT 자막을 읽지 못했어요.');
  addItems(items); commit();
}

async function transcribe() {
  if (!loggedIn()) throw new Error('자동 자막은 로그인 후 사용할 수 있어요.');
  const clip = S.project.clips.find(c => (c.kind === 'video' || c.kind === 'audio') && S.media.get(c.mediaId)?.blob);
  if (!clip) throw new Error('먼저 영상이나 음성 파일을 가져와 주세요.');
  const media = S.media.get(clip.mediaId), fd = new FormData();
  fd.append('audio', media.blob, media.name || 'audio.webm');
  const r = await fetch('/api/transcribe', { method: 'POST', headers: { Authorization: `Bearer ${auth.token}` }, body: fd });
  const data = await r.json(); if (!r.ok) throw new Error(data.error || '자동 자막에 실패했어요.');
  const items = (data.segments || []).map(x => ({ start: +x.start || 0, end: +x.end || (+x.start || 0) + 2, text: x.text?.trim() })).filter(x => x.text);
  if (!items.length && data.text) items.push({ start: 0, end: projDur(), text: data.text });
  addItems(items); commit();
}

export function openCaptions() {
  const file = h('input', { type: 'file', accept: '.srt,.vtt,text/plain', style: { display: 'none' } });
  const status = h('p', { class: 'muted small' }, 'SRT/VTT를 가져오거나, 로그인 후 자동 자막을 만들 수 있어요.');
  const body = h('div', {}, file, status,
    h('div', { class: 'row gap' },
      h('button', { class: 'btn', onclick: () => file.click() }, 'SRT/VTT 가져오기'),
      h('button', { class: 'btn primary', onclick: async () => { status.textContent = '음성을 분석하는 중…'; try { await transcribe(); close(); } catch (e) { status.textContent = e.message; } } }, '자동 자막 만들기')),
    h('div', { class: 'row gap', style: { marginTop: '12px' } },
      h('button', { class: 'btn sm', onclick: () => download(new Blob([subtitlesToSrt(textItems())], { type: 'application/x-subrip' }), `${S.project.name || '자막'}.srt`) }, 'SRT 저장'),
      h('button', { class: 'btn sm', onclick: () => download(new Blob([subtitlesToVtt(textItems())], { type: 'text/vtt' }), `${S.project.name || '자막'}.vtt`) }, 'VTT 저장')));
  file.onchange = async () => { try { await importFile(file.files[0]); close(); } catch (e) { status.textContent = e.message; } };
  const close = modal({ title: '자막', body, actions: [{ label: '닫기' }] });
}
