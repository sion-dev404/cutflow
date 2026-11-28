// Iconify 아이콘을 묶음으로 받아서 SVG 데이터로 만들어 씀 (아이콘마다 따로 요청하지 않음)
const sets = new Map();      // prefix -> { w, h, icons: Map(name -> {body, w, h}), aliases }
const inflight = new Map();  // prefix:name -> Promise
const failed = new Map();    // prefix:name -> 실패 시각 (잠깐 다시 묻지 않음)

function setOf(prefix) {
  let s = sets.get(prefix);
  if (!s) { s = { w: 16, h: 16, icons: new Map(), aliases: {} }; sets.set(prefix, s); }
  return s;
}

export async function loadIcons(ids) {
  const by = {};
  const waits = [];
  for (const id of ids) {
    const [p, n] = id.split(':');
    if (setOf(p).icons.has(n)) continue;
    if (inflight.has(id)) { waits.push(inflight.get(id)); continue; }
    if (Date.now() - (failed.get(id) || 0) < 30000) continue;
    (by[p] ||= []).push(n);
  }
  for (const [p, names] of Object.entries(by)) {
    for (let i = 0; i < names.length; i += 90) {
      const chunk = names.slice(i, i + 90);
      const pr = fetch(`https://api.iconify.design/${p}.json?icons=${chunk.join(',')}`)
        .then(r => { if (!r.ok) throw new Error(r.status === 429 ? '스티커 서버가 잠시 바빠요. 조금 뒤 다시 해 주세요.' : '스티커를 불러오지 못했어요.'); return r.json(); })
        .then(j => {
          const s = setOf(p);
          s.w = j.width || s.w; s.h = j.height || s.h;
          for (const [n, v] of Object.entries(j.icons || {})) s.icons.set(n, { body: v.body, w: v.width || j.width || 16, h: v.height || j.height || 16 });
          for (const [n, a] of Object.entries(j.aliases || {})) { const par = s.icons.get(a.parent); if (par) s.icons.set(n, par); }
        })
        .catch(e => { chunk.forEach(n => failed.set(p + ':' + n, Date.now())); throw e; })
        .finally(() => chunk.forEach(n => inflight.delete(p + ':' + n)));
      chunk.forEach(n => inflight.set(p + ':' + n, pr));
      waits.push(pr);
    }
  }
  await Promise.all(waits);
}

const cache = new Map();
// 이미 받은 아이콘이면 바로 SVG 데이터 주소를, 아니면 null
export function iconData(id, color, size = 512) {
  const key = id + '|' + (color || '') + '|' + size;
  if (cache.has(key)) return cache.get(key);
  const [p, n] = id.split(':');
  const ic = sets.get(p)?.icons.get(n);
  if (!ic) return null;
  const W = size, H = Math.round(size * ic.h / ic.w);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ic.w} ${ic.h}" width="${W}" height="${H}" style="color:${color || '#1d1c24'}">${ic.body.replace(/currentColor/g, color || '#1d1c24')}</svg>`;
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  cache.set(key, url);
  return url;
}
