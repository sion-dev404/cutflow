// 인터넷 자료실: 파일을 기기에 저장하지 않고 공개 자료실에서 바로 불러와 씀
// - 동영상: Wikimedia Commons (자유 라이선스)
// - 사진·음악·효과음: Openverse (CC0 · CC BY · CC BY-SA 만, 상업적 이용·편집 가능한 것)
// - 스티커·아이콘: Iconify (MIT · Apache · ISC 세트만)
import { S } from './store.js';
import { h, toast, fmtTime } from './ui.js';
import { icon } from './icons.js';
import { addRemote } from './media.js';
import { addMediaClip, addElement } from './actions.js';
import { loadIcons, iconData } from './iconify.js';

const OK_LICENSES = 'cc0,pdm,by,by-sa';
const LICENSE_NAME = { cc0: 'CC0 (자유 이용)', pdm: '퍼블릭 도메인', by: 'CC BY', 'by-sa': 'CC BY-SA' };

// 자주 쓰는 한글 검색어 → 영어
const KO = {
  바다: 'ocean', 해변: 'beach', 파도: 'waves', 하늘: 'sky', 구름: 'clouds', 노을: 'sunset', 일출: 'sunrise', 해돋이: 'sunrise', 밤: 'night', 별: 'stars', 우주: 'space', 달: 'moon',
  산: 'mountain', 숲: 'forest', 나무: 'tree', 꽃: 'flowers', 벚꽃: 'cherry blossom', 단풍: 'autumn leaves', 가을: 'autumn', 겨울: 'winter', 봄: 'spring', 여름: 'summer',
  눈: 'snow', 비: 'rain', 빗소리: 'rain', 천둥: 'thunder', 번개: 'lightning', 바람: 'wind', 불: 'fire', 불꽃: 'fireworks', 불꽃놀이: 'fireworks', 물: 'water', 강: 'river', 호수: 'lake', 폭포: 'waterfall',
  도시: 'city', 거리: 'street', 야경: 'city night', 건물: 'building', 다리: 'bridge', 길: 'road', 자동차: 'car', 차: 'car', 기차: 'train', 비행기: 'airplane', 배: 'boat', 자전거: 'bicycle', 지하철: 'subway',
  사람: 'people', 아이: 'children', 가족: 'family', 친구: 'friends', 손: 'hands', 얼굴: 'face', 웃음: 'laugh', 박수: 'applause', 군중: 'crowd', 춤: 'dance', 운동: 'exercise', 축구: 'soccer', 농구: 'basketball', 달리기: 'running',
  동물: 'animals', 강아지: 'dog', 개: 'dog', 고양이: 'cat', 새: 'bird', 새소리: 'birds', 물고기: 'fish', 말: 'horse', 곰: 'bear', 토끼: 'rabbit', 나비: 'butterfly', 벌: 'bee', 곤충: 'insect',
  음식: 'food', 커피: 'coffee', 빵: 'bread', 과일: 'fruit', 케이크: 'cake', 요리: 'cooking', 식당: 'restaurant', 카페: 'cafe', 술: 'drinks',
  사무실: 'office', 컴퓨터: 'computer', 기술: 'technology', 공부: 'study', 학교: 'school', 책: 'book', 돈: 'money', 비즈니스: 'business', 회의: 'meeting', 과학: 'science', 의료: 'medical',
  여행: 'travel', 한국: 'korea', 서울: 'seoul', 일본: 'japan', 파리: 'paris', 뉴욕: 'new york', 지도: 'map', 축제: 'festival', 파티: 'party', 생일: 'birthday', 결혼: 'wedding', 크리스마스: 'christmas', 새해: 'new year',
  배경: 'background', 추상: 'abstract', 질감: 'texture', 패턴: 'pattern', 빛: 'light', 조명: 'lights', 연기: 'smoke', 먼지: 'dust', 타임랩스: 'timelapse', 슬로모션: 'slow motion', 드론: 'aerial', 항공: 'aerial',
  피아노: 'piano', 기타: 'guitar', 드럼: 'drums', 바이올린: 'violin', 재즈: 'jazz', 힙합: 'hip hop', 록: 'rock', 클래식: 'classical', 전자: 'electronic', 신나는: 'upbeat', 잔잔한: 'calm', 슬픈: 'sad', 행복: 'happy',
  웅장한: 'epic', 긴장: 'suspense', 공포: 'horror', 귀여운: 'cute', 로파이: 'lofi', 어쿠스틱: 'acoustic', 앰비언트: 'ambient', 영화: 'cinematic', 게임: 'game',
  발소리: 'footsteps', 문: 'door', 종: 'bell', 알람: 'alarm', 시계: 'clock', 폭발: 'explosion', 총: 'gunshot', 휘슬: 'whistle', 휘파람: 'whistle', 카메라: 'camera', 키보드: 'keyboard', 전화: 'phone', 사이렌: 'siren', 개구리: 'frog', 닭: 'rooster',
  하트: 'heart', 화살표: 'arrow', 체크: 'check', 별표: 'star', 음악: 'music', 날씨: 'weather', 시간: 'time', 위치: 'location', 쇼핑: 'shopping', 말풍선: 'chat', 집: 'home', 사랑: 'love', 왕관: 'crown', 트로피: 'trophy',
  선물: 'gift', 풍선: 'balloon', 폭죽: 'party popper', 해: 'sun', 무지개: 'rainbow', 얼굴표정: 'face', 웃는: 'smile', 울음: 'cry', 화난: 'angry', 놀란: 'surprised',
};
export function toQuery(q) {
  q = q.trim();
  if (!/[가-힣]/.test(q)) return q;
  const out = q.split(/\s+/).map(w => KO[w] || KO[w.replace(/(소리|영상|사진|음악|배경)$/, '')] || '').filter(Boolean);
  return out.join(' ');
}

async function getJSON(url) {
  const r = await fetch(url);
  if (r.status === 429 || r.status === 401 || r.status === 403) throw new Error('자료실이 잠시 바빠요. 1~2분 뒤에 다시 검색해 주세요.');
  if (!r.ok) throw new Error('자료실에 연결하지 못했어요 (' + r.status + ')');
  return r.json();
}
const strip = s => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

// ---------- 제공처 ----------
const canVP9 = !!document.createElement('video').canPlayType?.('video/webm; codecs="vp9"');
export const providers = {
  // 위키미디어 + NASA 영상을 함께 보여줌
  async video(q, page) {
    const rs = await Promise.allSettled([providers.wcVideo(q, page), providers.nasaVideo(q, page)]);
    const ok = rs.filter(r => r.status === 'fulfilled').map(r => r.value);
    if (!ok.length) throw rs[0].reason;
    const a = ok[0]?.items || [], b = ok[1]?.items || [], items = [];
    for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i]) items.push(a[i]); if (b[i]) items.push(b[i]); }
    return { items, more: ok.some(x => x.more) };
  },
  async nasaVideo(q, page) {
    const j = await getJSON('https://images-api.nasa.gov/search?media_type=video&page_size=16&page=' + (page + 1) + '&q=' + encodeURIComponent(q));
    const items = (j.collection?.items || []).map(it => {
      const d = it.data?.[0]; if (!d) return null;
      const coll = String(it.href || '').replace('http://', 'https://');
      return {
        id: 'nasa:' + d.nasa_id, type: 'video', name: d.title || 'NASA 영상', url: null, poster: it.links?.[0]?.href?.replace('http://', 'https://'), duration: 0, w: 1280, h: 720,
        resolve: async () => {
          const files = await getJSON(encodeURI(coll));
          const pick = suf => files.find(f => new RegExp(suf + '\\.mp4$').test(f));
          const f = pick('~medium') || pick('~mobile') || pick('~small') || pick('~large') || files.find(f => /\.mp4$/.test(f));
          if (!f) throw new Error('이 영상 파일을 찾지 못했어요.');
          return encodeURI(f.replace('http://', 'https://'));
        },
        credit: { title: d.title, author: d.center ? 'NASA ' + d.center : 'NASA', license: 'NASA 공개 자료', url: 'https://images.nasa.gov/details/' + d.nasa_id, source: 'NASA Image and Video Library' },
      };
    }).filter(Boolean);
    return { items, more: items.length >= 16 };
  },
  async wcVideo(q, page) {
    const offset = page * 24;
    const url = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search'
      + '&gsrsearch=' + encodeURIComponent('filetype:video ' + q) + '&gsrnamespace=6&gsrlimit=24&gsroffset=' + offset
      + '&prop=videoinfo&viprop=url|size|mime|derivatives|extmetadata&viurlwidth=360';
    const j = await getJSON(url);
    const pages = Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index);
    const out = [];
    for (const p of pages) {
      const v = p.videoinfo?.[0]; if (!v || !v.duration) continue;
      const ders = (v.derivatives || []).filter(d => /webm/.test(d.type) && (canVP9 || !/vp9/.test(d.type)));
      const pick = ders.filter(d => d.height <= 720).sort((a, b) => b.height - a.height)[0] || ders[0];
      if (!pick) continue;
      const md = v.extmetadata || {};
      out.push({
        id: 'wc:' + p.pageid, type: 'video', name: p.title.replace(/^File:/, '').replace(/\.\w+$/, ''),
        url: pick.src, poster: v.thumburl, duration: v.duration, w: pick.width || v.width, h: pick.height || v.height,
        credit: { title: p.title.replace(/^File:/, ''), author: strip(md.Artist?.value).slice(0, 80) || '작성자 미상', license: strip(md.LicenseShortName?.value) || '자유 라이선스', url: v.descriptionurl, source: 'Wikimedia Commons' },
      });
    }
    return { items: out, more: !!j.continue };
  },
  async photo(q, page) {
    try { return await providers.ovPhoto(q, page); } catch (e) { return providers.wcPhoto(q, page); }
  },
  async music(q, page, cat = 'music') {
    try { return await providers.ovAudio(q, page, cat); } catch (e) { return providers.wcAudio(q + (cat === 'music' ? ' music' : ''), page); }
  },
  sfx(q, page) { return providers.music(q, page, 'sound_effect'); },
  // 위키미디어 커먼즈 사진 (Openverse가 바쁠 때)
  async wcPhoto(q, page) {
    const j = await getJSON('https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search'
      + '&gsrsearch=' + encodeURIComponent('filetype:bitmap ' + q) + '&gsrnamespace=6&gsrlimit=30&gsroffset=' + page * 30
      + '&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=1920');
    const pages = Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index);
    return {
      items: pages.map(p => p.imageinfo?.[0]).map((v, i) => v && v.thumburl && {
        id: 'wci:' + pages[i].pageid, type: 'image', name: pages[i].title.replace(/^File:/, '').replace(/\.\w+$/, ''),
        url: v.thumburl, poster: v.thumburl.replace(/\/\d+px-/, '/330px-'), w: v.thumbwidth, h: v.thumbheight,
        credit: { title: pages[i].title.replace(/^File:/, ''), author: strip(v.extmetadata?.Artist?.value).slice(0, 80) || '작성자 미상', license: strip(v.extmetadata?.LicenseShortName?.value) || '자유 라이선스', url: v.descriptionurl, source: 'Wikimedia Commons' },
      }).filter(Boolean),
      more: !!j.continue,
    };
  },
  // 위키미디어 커먼즈 소리 (mp3 변환본 사용)
  async wcAudio(q, page) {
    const j = await getJSON('https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search'
      + '&gsrsearch=' + encodeURIComponent('filetype:audio ' + q) + '&gsrnamespace=6&gsrlimit=24&gsroffset=' + page * 24
      + '&prop=videoinfo&viprop=url|size|mime|derivatives|extmetadata');
    const pages = Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index);
    const items = [];
    for (const p of pages) {
      const v = p.videoinfo?.[0]; if (!v || !v.duration) continue;
      const mp3 = (v.derivatives || []).find(d => /mpeg/.test(d.type));
      const src = mp3?.src || v.url;
      const md = v.extmetadata || {};
      items.push({ id: 'wca:' + p.pageid, type: 'audio', name: p.title.replace(/^File:/, '').replace(/\.\w+$/, ''), url: src, duration: v.duration, poster: null,
        credit: { title: p.title.replace(/^File:/, ''), author: strip(md.Artist?.value).slice(0, 80) || '작성자 미상', license: strip(md.LicenseShortName?.value) || '자유 라이선스', url: v.descriptionurl, source: 'Wikimedia Commons' } });
    }
    return { items, more: !!j.continue };
  },
  async ovPhoto(q, page) {
    const j = await getJSON('https://api.openverse.org/v1/images/?q=' + encodeURIComponent(q) + '&page=' + (page + 1) + '&page_size=30&license=' + OK_LICENSES + '&mature=false');
    return {
      items: j.results.map(r => ({
        id: 'ov:' + r.id, type: 'image', name: r.title || '사진', url: r.thumbnail + '?full_size=true', poster: r.thumbnail, w: r.width, h: r.height,
        credit: { title: r.title, author: r.creator || '작성자 미상', license: LICENSE_NAME[r.license] || r.license, url: r.foreign_landing_url, source: r.source },
      })),
      more: page + 1 < j.page_count,
    };
  },
  async ovAudio(q, page, cat = 'music') {
    const j = await getJSON('https://api.openverse.org/v1/audio/?q=' + encodeURIComponent(q) + '&page=' + (page + 1) + '&page_size=24&license=' + OK_LICENSES + '&category=' + cat + '&mature=false');
    return {
      items: j.results.filter(r => r.url && r.duration).map(r => ({
        id: 'ova:' + r.id, type: 'audio', name: r.title || '소리', url: r.url, duration: r.duration / 1000, poster: null,
        credit: { title: r.title, author: r.creator || '작성자 미상', license: LICENSE_NAME[r.license] || r.license, url: r.foreign_landing_url, source: r.source },
      })),
      more: page + 1 < j.page_count,
    };
  },
};

// Iconify (스티커·아이콘)
export const STICKER_SETS = [['fluent-emoji', '입체 이모지'], ['fluent-emoji-flat', '평면 이모지'], ['noto', '노토 이모지'], ['flat-color-icons', '컬러 아이콘']];
export const ICON_SETS = 'mdi,ph,tabler,lucide,material-symbols';
const setCache = new Map();
async function iconSet(prefix) {
  if (!setCache.has(prefix)) {
    const j = await getJSON('https://api.iconify.design/collection?prefix=' + prefix);
    const names = new Set(j.uncategorized || []);
    for (const arr of Object.values(j.categories || {})) arr.forEach(n => names.add(n));
    setCache.set(prefix, [...names].filter(n => !/-(light|medium|medium-dark|dark|medium-light)$/.test(n) && !/skin-tone/.test(n)));
  }
  return setCache.get(prefix);
}
async function iconSearch(q, prefixes, limit = 96) {
  const j = await getJSON('https://api.iconify.design/search?query=' + encodeURIComponent(q) + '&limit=' + limit + '&prefixes=' + prefixes);
  return j.icons || [];
}
const iconSrc = (id, color) => iconData(id, color, 96) || '';

// ---------- 화면 ----------
const CHIPS = {
  video: ['자연', '바다', '하늘', '구름', '노을', '도시', '야경', '불꽃놀이', '비', '눈', '숲', '꽃', '우주', '동물', '새', '드론', '타임랩스', '불', '물', '여행', '사람', '음식'],
  photo: ['배경', '하늘', '바다', '노을', '산', '꽃', '도시', '음식', '커피', '고양이', '강아지', '사무실', '책', '여행', '파티', '질감', '추상', '빛', '겨울', '봄'],
  music: ['잔잔한', '신나는', '피아노', '기타', '로파이', '재즈', '힙합', '전자', '어쿠스틱', '영화', '웅장한', '슬픈', '행복', '앰비언트', '게임', '클래식'],
  sfx: ['박수', '웃음', '새소리', '빗소리', '파도', '바람', '천둥', '발소리', '문', '종', '알람', '폭발', '자동차', '키보드', '카메라', '휘슬', '사이렌', '군중'],
  icon: ['화살표', '하트', '별표', '체크', '음악', '날씨', '시간', '위치', '쇼핑', '말풍선', '집', '사람', '카메라', '전화', '선물', '왕관', '트로피', '음식'],
};
const DEFAULT_Q = { video: 'nature', photo: 'landscape', music: 'calm', sfx: 'applause', icon: 'arrow' };
const state = {};

export function renderStock(panel, kind) {
  const st = state[kind] ||= { q: '', page: 0 };
  const results = h('div', { class: kind === 'icon' || kind === 'sticker' ? 'icon-grid' : kind === 'music' || kind === 'sfx' ? 'audio-list' : 'stock-grid' });
  const status = h('div', { class: 'stock-status muted small' });
  const more = h('button', { class: 'btn ghost full', style: { display: 'none' }, onclick: () => load(st.q, st.page + 1, true) }, '더 보기');
  let color = st.color || '';
  const input = h('input', { class: 'inp search', type: 'search', placeholder: placeholder(kind), value: st.q });
  const form = h('form', { class: 'search-row', onsubmit: e => { e.preventDefault(); load(input.value, 0); } }, icon('zoomIn', 18), input);
  panel.append(form);
  if (kind === 'sticker') {
    panel.append(h('div', { class: 'chips scroll' }, STICKER_SETS.map(([p, n]) => h('button', { class: 'chip' + ((st.set || STICKER_SETS[0][0]) === p ? ' on' : ''), onclick: e => { st.set = p; st.q = ''; input.value = ''; mark(e); load('', 0); } }, n))));
  } else {
    panel.append(h('div', { class: 'chips scroll' }, CHIPS[kind].map(c => h('button', { class: 'chip', onclick: e => { input.value = c; mark(e); load(c, 0); } }, c))));
  }
  if (kind === 'icon') {
    const cp = h('input', { type: 'color', value: color || '#1d1c24', oninput: e => { color = st.color = e.target.value; results.querySelectorAll('img[data-id]').forEach(i => (i.src = iconSrc(i.dataset.id, color))); } });
    panel.append(h('label', { class: 'row' }, h('span', { class: 'rl' }, '아이콘 색'), cp));
  }
  panel.append(results, status, more, h('p', { class: 'muted tiny' }, credits(kind)));

  function mark(e) { e.currentTarget.parentNode.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === e.currentTarget)); }

  let seq = 0;
  async function load(q, page, append = false) {
    st.q = q; st.page = page;
    const my = ++seq;
    if (!append) results.innerHTML = '';
    status.textContent = '불러오는 중…'; more.style.display = 'none';
    try {
      if (kind === 'sticker' || kind === 'icon') {
        const set = st.set || STICKER_SETS[0][0];
        let ids;
        if (q.trim()) {
          const eq = toQuery(q);
          if (!eq) { status.textContent = '이 단어는 아직 몰라요. 영어로 검색해 보세요 (예: cat, heart).'; return; }
          ids = await iconSearch(eq, kind === 'sticker' ? set : ICON_SETS, 120);
        } else if (kind === 'sticker') {
          const all = await iconSet(set);
          ids = all.slice(page * 120, page * 120 + 120).map(n => set + ':' + n);
          more.style.display = (page + 1) * 120 < all.length ? '' : 'none';
        } else ids = await iconSearch(DEFAULT_Q.icon, ICON_SETS, 120);
        if (my !== seq) return;
        await loadIcons(ids);
        if (my !== seq) return;
        for (const id of ids) results.append(h('button', { class: 'icon-cell', title: id.split(':')[1].replace(/-/g, ' '), onclick: () => addIcon(id, kind === 'icon' ? color || null : null) },
          h('img', { src: iconSrc(id, kind === 'icon' ? color : null), loading: 'lazy', alt: '', 'data-id': kind === 'icon' ? id : null })));
        status.textContent = ids.length ? '' : '찾는 자료가 없어요.';
        return;
      }
      let eq = q.trim() ? toQuery(q) : DEFAULT_Q[kind];
      if (!eq) { status.textContent = '이 단어는 아직 몰라요. 영어로 검색하면 더 많이 나와요 (예: ocean, city).'; return; }
      const r = await providers[kind](eq, page);
      if (my !== seq) return;
      for (const it of r.items) results.append(card(kind, it));
      status.textContent = r.items.length ? '' : '찾는 자료가 없어요. 다른 단어로 찾아보세요.';
      more.style.display = r.more ? '' : 'none';
    } catch (e) { if (my === seq) status.textContent = e.message; }
  }
  if (!results.children.length) load(st.q, 0);
}

function placeholder(kind) {
  return { video: '동영상 검색 (예: 바다, 도시, 불꽃놀이)', photo: '사진 검색 (예: 하늘, 커피, 꽃)', music: '음악 검색 (예: 피아노, 잔잔한)', sfx: '효과음 검색 (예: 박수, 빗소리)', sticker: '스티커 검색 (예: 고양이, 하트, cake)', icon: '아이콘 검색 (예: 화살표, star)' }[kind];
}
function credits(kind) {
  return {
    video: '동영상 제공: Wikimedia Commons(자유 라이선스)와 NASA(공개 자료). 출처 표시가 필요한 자료가 있어요 — 내보내기 화면에서 출처 목록을 복사할 수 있어요.',
    photo: '사진 제공: Openverse. 상업적 이용·편집이 가능한 CC0·CC BY·CC BY-SA 자료만 보여요.',
    music: '음악 제공: Openverse (Jamendo, Freesound 등). 상업적 이용·편집이 가능한 자료만 보여요.',
    sfx: '효과음 제공: Openverse (Freesound 등). 상업적 이용·편집이 가능한 자료만 보여요.',
    sticker: '스티커 제공: Microsoft Fluent Emoji (MIT), Google Noto Emoji (Apache 2.0) — Iconify를 통해 불러와요.',
    icon: '아이콘 제공: Material Design Icons, Phosphor, Tabler, Lucide, Material Symbols (MIT·Apache·ISC).',
  }[kind];
}

let previewAudio = null;
function card(kind, it) {
  if (kind === 'music' || kind === 'sfx') {
    const pb = h('button', { class: 'icon-btn sm', title: '미리 듣기', onclick: e => {
      e.stopPropagation();
      if (previewAudio && previewAudio.dataset.id === it.id && !previewAudio.paused) { previewAudio.pause(); pb.replaceChildren(icon('play', 16)); return; }
      previewAudio?.pause(); document.querySelectorAll('.audio-row .icon-btn').forEach(b => b.replaceChildren(icon('play', 16)));
      previewAudio = new Audio(it.url); previewAudio.dataset.id = it.id; previewAudio.play().catch(() => toast('재생할 수 없는 소리예요.'));
      pb.replaceChildren(icon('pause', 16));
      previewAudio.onended = () => pb.replaceChildren(icon('play', 16));
    } }, icon('play', 16));
    return h('div', { class: 'audio-row', title: `${it.credit.author} · ${it.credit.license}` }, pb,
      h('div', { class: 'ar-txt' }, h('b', {}, it.name), h('small', {}, `${it.credit.author} · ${fmtTime(it.duration, false)}`)),
      h('button', { class: 'icon-btn sm add', title: '추가', onclick: () => addStock(it) }, icon('plus', 18)));
  }
  const img = h('img', { src: it.poster, loading: 'lazy', alt: '' });
  const el = h('button', { class: 'stock-card', title: `${it.name}\n${it.credit.author} · ${it.credit.license}`, onclick: () => addStock(it) }, img,
    kind === 'video' ? h('span', { class: 'dur' }, fmtTime(it.duration, false)) : null, h('span', { class: 'plus' }, icon('plus', 16)));
  if (kind === 'video' && matchMedia('(hover: hover)').matches) {
    let v = null, timer = 0;
    el.addEventListener('pointerenter', () => { timer = setTimeout(() => { v = h('video', { src: it.url, muted: true, autoplay: true, loop: true, playsinline: true, class: 'hover-vid' }); v.muted = true; el.append(v); }, 350); });
    el.addEventListener('pointerleave', () => { clearTimeout(timer); if (v) { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); v = null; } });
  }
  return el;
}

// 원격 영상·소리의 길이와 크기를 메타데이터만 받아서 확인
function probeRemote(url, type) {
  return new Promise(res => {
    const el = document.createElement(type === 'audio' ? 'audio' : 'video'); el.preload = 'metadata'; el.crossOrigin = 'anonymous'; el.muted = true;
    const done = v => { el.removeAttribute('src'); el.load?.(); res(v); };
    el.onloadedmetadata = () => done({ duration: isFinite(el.duration) ? el.duration : 0, w: el.videoWidth || 0, h: el.videoHeight || 0 });
    el.onerror = () => done(null); setTimeout(() => done(null), 9000); el.src = url;
  });
}
async function addStock(it) {
  let m = [...S.media.values()].find(x => x.remote && x.name === it.name && (!it.url || x.remote === it.url));
  if (!m) {
    toast('불러오는 중…', 1500);
    try { if (!it.url && it.resolve) it.url = await it.resolve(); } catch (e) { toast(e.message || '자료를 불러오지 못했어요.'); return; }
    if (it.type === 'image' && (!it.w || !it.h)) {
      try { const i = new Image(); i.crossOrigin = 'anonymous'; i.src = it.url; await i.decode(); it.w = i.naturalWidth; it.h = i.naturalHeight; } catch { toast('이 사진을 불러오지 못했어요.'); return; }
    }
    if ((it.type === 'video' || it.type === 'audio') && !it.duration) {
      const p = await probeRemote(it.url, it.type);
      if (!p) { toast('이 자료는 브라우저에서 재생할 수 없어요. 다른 자료를 골라 보세요.'); return; }
      it.duration = p.duration || 10; it.w = p.w || it.w; it.h = p.h || it.h;
    }
    m = addRemote({ name: it.name, type: it.type, url: it.url, poster: it.poster, duration: it.duration, w: it.w, h: it.h, credit: it.credit });
  }
  addMediaClip(m, it.type === 'audio' ? { mode: 'free', time: S.time } : {});
  toast(`추가했어요 · ${it.credit.license}`);
}

function addIcon(id, color) {
  addElement('icon', { icon: { id, color, size: 360 }, dur: 4, animIn: 'pop', name: id.split(':')[1] });
}
