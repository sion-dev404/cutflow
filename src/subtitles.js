// SRT/VTT 가져오기·내보내기와 자막 시간 처리
const time = s => {
  const m = String(s).trim().replace(',', '.').match(/^(?:(\d+):)?([0-5]?\d):([0-5]?\d(?:\.\d+)?)$/);
  if (!m) return 0;
  return (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3];
};
const stamp = (n, comma = true) => {
  const total = Math.max(0, Math.round((Number(n) || 0) * 1000));
  const h = Math.floor(total / 3600000), m = Math.floor(total / 60000) % 60, s = Math.floor(total / 1000) % 60, ms = total % 1000;
  const p = (v, l = 2) => String(v).padStart(l, '0');
  return `${p(h)}:${p(m)}:${p(s)}${comma ? ',' : '.'}${p(ms, 3)}`;
};

export function parseSubtitles(text) {
  const clean = String(text || '').replace(/^﻿/, '').replace(/\r/g, '').replace(/^WEBVTT[^\n]*\n/i, '').trim();
  if (!clean) return [];
  return clean.split(/\n\s*\n/).map((b, i) => {
    const lines = b.split('\n').map(x => x.trim()).filter(Boolean);
    const ti = lines.findIndex(x => x.includes('-->'));
    if (ti < 0) return null;
    const [a, btime] = lines[ti].split(/\s*-->\s*/);
    const body = lines.slice(ti + 1).join('\n').replace(/<[^>]+>/g, '').replace(/\{\\[^}]*\}/g, '');
    return { id: `sub-${i + 1}`, start: time(a), end: time((btime || '').split(/\s+/)[0]), text: body };
  }).filter(x => x && x.end > x.start && x.text);
}

export function subtitlesToSrt(items) {
  return items.map((x, i) => `${i + 1}\r\n${stamp(x.start)} --> ${stamp(x.end)}\r\n${x.text}\r\n`).join('\r\n');
}
export function subtitlesToVtt(items) {
  return `WEBVTT\n\n${items.map(x => `${stamp(x.start, false)} --> ${stamp(x.end, false)}\n${x.text}\n`).join('\n')}`;
}
export const formatSubtitleTime = stamp;
