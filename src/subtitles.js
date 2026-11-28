// SRT/VTT 가져오기·내보내기와 자막 시간 처리
const time = s => {
  const m = String(s).trim().replace(',', '.').match(/^(\d+):([0-5]\d):([0-5]\d(?:\.\d+)?)$/);
  if (!m) return 0;
  return +m[1] * 3600 + +m[2] * 60 + +m[3];
};
const stamp = (n, comma = true) => {
  n = Math.max(0, Number(n) || 0);
  const h = Math.floor(n / 3600), m = Math.floor(n / 60) % 60, s = Math.floor(n) % 60;
  const ms = Math.round((n - Math.floor(n)) * 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}${comma ? ',' : '.'}${String(ms).padStart(3, '0')}`;
};

export function parseSubtitles(text) {
  const blocks = String(text || '').replace(/^WEBVTT[^\n]*\n/i, '').trim().split(/\n\s*\n/);
  return blocks.map((b, i) => {
    const lines = b.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    const ti = lines.findIndex(x => x.includes('-->'));
    if (ti < 0) return null;
    const [a, btime] = lines[ti].split(/\s+-->\s+/);
    return { id: `sub-${i + 1}`, start: time(a), end: time(btime.split(/\s+/)[0]), text: lines.slice(ti + 1).join('\n') };
  }).filter(x => x && x.end > x.start && x.text);
}

export function subtitlesToSrt(items) {
  return items.map((x, i) => `${i + 1}\n${stamp(x.start)} --> ${stamp(x.end)}\n${x.text}\n`).join('\n');
}
export function subtitlesToVtt(items) {
  return `WEBVTT\n\n${items.map(x => `${stamp(x.start, false)} --> ${stamp(x.end, false)}\n${x.text}\n`).join('\n')}`;
}
export const formatSubtitleTime = stamp;
