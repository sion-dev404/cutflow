// 텍스트 스타일 생성기: 38가지 모양 × 8가지 색 = 300종 (글꼴·외곽선·입체·네온·박스·그라데이션 등)
const COLORS = [
  { n: '흰색', a: '#ffffff', b: '#cfd2e0', d: '#16151c' },
  { n: '노랑', a: '#ffe14d', b: '#ff9f1a', d: '#3b2300' },
  { n: '분홍', a: '#ff7ad9', b: '#ff4f8b', d: '#4a0030' },
  { n: '하늘', a: '#7cf3ff', b: '#3d8bff', d: '#00264d' },
  { n: '연두', a: '#b8ff6a', b: '#2bd95b', d: '#06330f' },
  { n: '주황', a: '#ffb347', b: '#ff5a1f', d: '#401400' },
  { n: '보라', a: '#d2b8ff', b: '#7c5cff', d: '#1d0b4d' },
  { n: '빨강', a: '#ff6a6a', b: '#d6232e', d: '#3b0006' },
];
const KO_TITLE = ['Black Han Sans', 'Do Hyeon', 'Jua', 'Gasoek One', 'Bagel Fat One', 'Gugi', 'Yeon Sung', 'Stylish'];
const KO_HAND = ['Nanum Pen Script', 'Gaegu', 'East Sea Dokdo', 'Gamja Flower', 'Hi Melody', 'Poor Story', 'Cute Font', 'Single Day'];
const KO_SERIF = ['Nanum Myeongjo', 'Gowun Batang', 'Song Myung', 'Hahmlet'];
const KO_SANS = ['Noto Sans KR', 'Gothic A1', 'Nanum Gothic', 'IBM Plex Sans KR', 'Gowun Dodum', 'Orbit'];
const EN_DISPLAY = ['Bebas Neue', 'Anton', 'Oswald', 'Archivo Black', 'Bangers', 'Luckiest Guy', 'Righteous', 'Bungee'];
const EN_SCRIPT = ['Pacifico', 'Lobster', 'Dancing Script', 'Caveat', 'Satisfy', 'Permanent Marker'];
const EN_CLEAN = ['Montserrat', 'Poppins', 'Inter', 'Raleway', 'Playfair Display', 'Comfortaa'];

// [이름, 분류, 글꼴 후보, 값 만드는 함수(색, 글꼴), 추가 속성(y, animIn …)]
const L = (name, cat, fonts, make, extra = {}) => ({ name, cat, fonts, make, extra });
const base = (f, size = 110, bold = false) => ({ font: f, size, bold });
const LOOKS = [
  L('기본', '기본', KO_SANS, (c, f) => ({ ...base(f, 96, true), color: c.a })),
  L('굵은 제목', '기본', KO_TITLE, (c, f) => ({ ...base(f, 120), color: c.a })),
  L('깔끔한 영문', '기본', EN_CLEAN, (c, f) => ({ ...base(f, 100, true), color: c.a })),
  L('굵은 영문', '기본', EN_DISPLAY, (c, f) => ({ ...base(f, 130), color: c.a })),
  L('외곽선', '외곽선', KO_TITLE, (c, f) => ({ ...base(f, 120), color: c.a, stroke: 10, strokeColor: c.d })),
  L('흰 외곽선', '외곽선', KO_TITLE, (c, f) => ({ ...base(f, 120), color: c.b, stroke: 9, strokeColor: '#ffffff', shadow: 8 })),
  L('이중 외곽선', '외곽선', KO_TITLE, (c, f) => ({ ...base(f, 120), color: c.a, stroke: 7, strokeColor: c.d, stroke2: 9, stroke2Color: '#ffffff' })),
  L('속 빈 글씨', '외곽선', EN_DISPLAY, (c, f) => ({ ...base(f, 140), color: 'rgba(0,0,0,0)', stroke: 3.5, strokeColor: c.a })),
  L('유튜브 자막', '외곽선', KO_TITLE, (c, f) => ({ ...base(f, 100), color: c.a, stroke: 9, strokeColor: '#000000', shadow: 8 }), { y: 0.86 }),
  L('입체 그림자', '입체', KO_TITLE, (c, f) => ({ ...base(f, 120), color: c.a, depth: 14, depthColor: c.d })),
  L('깊은 입체', '입체', EN_DISPLAY, (c, f) => ({ ...base(f, 140), color: c.a, depth: 28, depthColor: c.b })),
  L('레트로 입체', '입체', EN_DISPLAY, (c, f) => ({ ...base(f, 140), color: c.a, color2: c.b, grad: true, gradAngle: 90, depth: 12, depthColor: c.d, stroke: 4, strokeColor: c.d })),
  L('스티커', '입체', KO_TITLE, (c, f) => ({ ...base(f, 120), color: c.a, stroke: 6, strokeColor: c.d, stroke2: 11, stroke2Color: '#ffffff', shadow: 14 })),
  L('하드 그림자', '입체', EN_CLEAN, (c, f) => ({ ...base(f, 110, true), color: c.a, depth: 10, depthColor: c.d, depthAngle: 45 })),
  L('네온', '네온·빛', KO_TITLE.concat(EN_DISPLAY), (c, f) => ({ ...base(f, 130), color: c.a, shadow: 38, shadowColor: c.b })),
  L('은은한 빛', '네온·빛', KO_SANS, (c, f) => ({ ...base(f, 100, true), color: '#ffffff', shadow: 26, shadowColor: c.a })),
  L('불타는 빛', '네온·빛', KO_TITLE, (c, f) => ({ ...base(f, 130), color: c.a, color2: c.b, grad: true, shadow: 32, shadowColor: c.b })),
  L('깜빡이는 네온', '네온·빛', KO_TITLE, (c, f) => ({ ...base(f, 130), color: c.a, shadow: 34, shadowColor: c.b, anim: 'neonFlicker' })),
  L('검정 박스', '박스·라벨', KO_SANS, (c, f) => ({ ...base(f, 78, true), color: c.a, bg: true, bgColor: '#000000', bgAlpha: 0.72, bgPad: 20, bgRadius: 8 }), { y: 0.86 }),
  L('컬러 박스', '박스·라벨', KO_TITLE, (c, f) => ({ ...base(f, 96), color: '#ffffff', bg: true, bgColor: c.b, bgAlpha: 1, bgPad: 22, bgRadius: 6 })),
  L('둥근 라벨', '박스·라벨', KO_TITLE, (c, f) => ({ ...base(f, 90), color: c.d, bg: true, bgColor: c.a, bgAlpha: 1, bgPad: 26, bgRadius: 80 })),
  L('흰 박스', '박스·라벨', KO_SANS, (c, f) => ({ ...base(f, 78, true), color: c.d, bg: true, bgColor: '#ffffff', bgAlpha: 0.96, bgPad: 20, bgRadius: 12 })),
  L('형광펜', '박스·라벨', KO_SANS, (c, f) => ({ ...base(f, 92, true), color: '#16151c', hl: c.a, hlAlpha: 0.95 })),
  L('그라데이션', '그라데이션', KO_TITLE, (c, f) => ({ ...base(f, 130), color: c.a, color2: c.b, grad: true, gradAngle: 90 })),
  L('가로 그라데이션', '그라데이션', EN_DISPLAY, (c, f) => ({ ...base(f, 140), color: c.a, color2: c.b, grad: true, gradAngle: 0 })),
  L('그라데이션 외곽선', '그라데이션', KO_TITLE, (c, f) => ({ ...base(f, 130), color: c.a, color2: c.b, grad: true, stroke: 8, strokeColor: c.d })),
  L('무지개', '그라데이션', KO_TITLE, (c, f) => ({ ...base(f, 120), color: c.a, stroke: 5, strokeColor: c.d, anim: 'rainbow' })),
  L('손글씨', '손글씨', KO_HAND, (c, f) => ({ ...base(f, 130), color: c.a, stroke: 5, strokeColor: c.d })),
  L('굵은 손글씨', '손글씨', KO_HAND, (c, f) => ({ ...base(f, 150), color: c.a, stroke: 9, strokeColor: c.d, stroke2: 8, stroke2Color: '#ffffff' })),
  L('메모지 글씨', '손글씨', KO_HAND, (c, f) => ({ ...base(f, 110), color: '#16151c', bg: true, bgColor: c.a, bgAlpha: 1, bgPad: 30, bgRadius: 6 }), { rot: -3 }),
  L('필기체', '영문 필기', EN_SCRIPT, (c, f) => ({ ...base(f, 140), color: c.a, shadow: 10, shadowColor: c.d })),
  L('필기체 네온', '영문 필기', EN_SCRIPT, (c, f) => ({ ...base(f, 150), color: c.a, shadow: 34, shadowColor: c.b })),
  L('레트로 게임', '레트로·게임', ['Press Start 2P'], (c, f) => ({ ...base(f, 64), color: c.a, stroke: 6, strokeColor: c.d, depth: 6, depthColor: c.d })),
  L('아케이드', '레트로·게임', ['Bungee', 'Bangers', 'Luckiest Guy'], (c, f) => ({ ...base(f, 120), color: c.a, stroke: 8, strokeColor: c.d, depth: 10, depthColor: c.b })),
  L('감성 명조', '감성', KO_SERIF, (c, f) => ({ ...base(f, 96), color: c.a, spacing: 6, shadow: 8, shadowColor: '#000000' })),
  L('시네마 타이틀', '감성', ['Playfair Display', 'Raleway', 'Montserrat'], (c, f) => ({ ...base(f, 90), color: c.a, spacing: 22, upper: true })),
  L('얇은 미니멀', '감성', EN_CLEAN, (c, f) => ({ ...base(f, 90), color: c.a, spacing: 14 })),
  L('글리치', '효과', KO_TITLE.concat(EN_DISPLAY), (c, f) => ({ ...base(f, 130), color: c.a, split: 6 })),
  L('색 분리 굵게', '효과', EN_DISPLAY, (c, f) => ({ ...base(f, 150), color: c.a, split: 11, stroke: 2, strokeColor: c.d })),
  L('글자 톡', '글자 애니메이션', KO_TITLE, (c, f) => ({ ...base(f, 120), color: c.a, stroke: 8, strokeColor: c.d, anim: 'popChars' })),
  L('물결 글자', '글자 애니메이션', KO_TITLE, (c, f) => ({ ...base(f, 110), color: c.a, stroke: 6, strokeColor: c.d, anim: 'wave' })),
  L('타자기', '글자 애니메이션', ['Nanum Gothic Coding', 'Nanum Myeongjo', 'Gothic A1'], (c, f) => ({ ...base(f, 80), color: c.a, anim: 'typewriter' })),
  L('노래방 색칠', '글자 애니메이션', KO_TITLE, (c, f) => ({ ...base(f, 110), color: '#ffffff', color2: c.a, stroke: 8, strokeColor: c.d, anim: 'karaoke' })),
];

export const TEXT_CATS = [...new Set(LOOKS.map(l => l.cat))];
export const TEXT_COLORS = COLORS;
export const TEXT_STYLES = [];
LOOKS.forEach((lk, li) => {
  COLORS.forEach((c, ci) => {
    const font = lk.fonts[(ci + li) % lk.fonts.length];
    TEXT_STYLES.push({ id: `t${li}_${ci}`, name: `${lk.name} · ${c.n}`, cat: lk.cat, color: c.n, font, t: { content: '', ...lk.make(c, font) }, extra: lk.extra });
  });
});
