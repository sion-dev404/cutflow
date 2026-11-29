// 글꼴 목록 (Google Fonts, 쓸 때만 불러와요). [가족 이름, 표시 이름, 분류]
const F = (family, label, cat) => [family, label || family, cat];
export const FONT_LIST = [
  // 한글 고딕·기본
  F('Noto Sans KR', '본고딕', '한글 고딕'), F('Nanum Gothic', '나눔고딕', '한글 고딕'), F('Gothic A1', '고딕 A1', '한글 고딕'), F('IBM Plex Sans KR', 'IBM 플렉스', '한글 고딕'),
  F('Gowun Dodum', '고운돋움', '한글 고딕'), F('Orbit', '오르빗', '한글 고딕'), F('Sunflower', '해바라기', '한글 고딕'), F('Nanum Gothic Coding', '나눔고딕 코딩', '한글 고딕'),
  // 한글 제목·디스플레이
  F('Black Han Sans', '검은고딕', '한글 제목'), F('Do Hyeon', '도현', '한글 제목'), F('Jua', '주아', '한글 제목'), F('Gasoek One', '가석', '한글 제목'), F('Bagel Fat One', '베이글', '한글 제목'),
  F('Gugi', '구기', '한글 제목'), F('Yeon Sung', '연성', '한글 제목'), F('Stylish', '스타일리시', '한글 제목'), F('Dongle', '동글', '한글 제목'), F('Diphylleia', '디필레이아', '한글 제목'), F('Moirai One', '모이라이', '한글 제목'),
  F('Kirang Haerang', '기랑해랑', '한글 제목'), F('Black And White Picture', '흑백사진', '한글 제목'),
  // 한글 손글씨
  F('Nanum Pen Script', '나눔손글씨 펜', '한글 손글씨'), F('Nanum Brush Script', '나눔손글씨 붓', '한글 손글씨'), F('Gaegu', '개구', '한글 손글씨'), F('East Sea Dokdo', '동해 독도', '한글 손글씨'), F('Dokdo', '독도', '한글 손글씨'),
  F('Gamja Flower', '감자꽃', '한글 손글씨'), F('Hi Melody', '하이멜로디', '한글 손글씨'), F('Poor Story', '푸어스토리', '한글 손글씨'), F('Cute Font', '귀여운 글꼴', '한글 손글씨'), F('Single Day', '싱글데이', '한글 손글씨'),
  // 한글 명조
  F('Nanum Myeongjo', '나눔명조', '한글 명조'), F('Gowun Batang', '고운바탕', '한글 명조'), F('Song Myung', '송명', '한글 명조'), F('Hahmlet', '함렛', '한글 명조'), F('Noto Serif KR', '본명조', '한글 명조'),
  // 영문 깔끔
  F('Montserrat', '', '영문 깔끔'), F('Poppins', '', '영문 깔끔'), F('Inter', '', '영문 깔끔'), F('Raleway', '', '영문 깔끔'), F('Roboto', '', '영문 깔끔'), F('Open Sans', '', '영문 깔끔'), F('Lato', '', '영문 깔끔'),
  F('Nunito', '', '영문 깔끔'), F('Quicksand', '', '영문 깔끔'), F('Rubik', '', '영문 깔끔'), F('Work Sans', '', '영문 깔끔'), F('DM Sans', '', '영문 깔끔'), F('Space Grotesk', '', '영문 깔끔'), F('Barlow', '', '영문 깔끔'),
  F('Comfortaa', '', '영문 깔끔'), F('Josefin Sans', '', '영문 깔끔'), F('Manrope', '', '영문 깔끔'), F('Urbanist', '', '영문 깔끔'),
  // 영문 굵은 제목
  F('Bebas Neue', '', '영문 제목'), F('Anton', '', '영문 제목'), F('Oswald', '', '영문 제목'), F('Archivo Black', '', '영문 제목'), F('Bangers', '', '영문 제목'), F('Luckiest Guy', '', '영문 제목'), F('Righteous', '', '영문 제목'),
  F('Bungee', '', '영문 제목'), F('Shrikhand', '', '영문 제목'), F('Monoton', '', '영문 제목'), F('Rubik Mono One', '', '영문 제목'), F('Fjalla One', '', '영문 제목'), F('Teko', '', '영문 제목'), F('Russo One', '', '영문 제목'),
  F('Staatliches', '', '영문 제목'), F('Passion One', '', '영문 제목'), F('Alfa Slab One', '', '영문 제목'), F('Titan One', '', '영문 제목'), F('Fredoka', '', '영문 제목'), F('Chewy', '', '영문 제목'), F('Lilita One', '', '영문 제목'),
  F('Paytone One', '', '영문 제목'), F('Sigmar One', '', '영문 제목'), F('Bowlby One', '', '영문 제목'), F('Black Ops One', '', '영문 제목'), F('Bungee Inline', '', '영문 제목'), F('Baloo 2', '', '영문 제목'),
  // 영문 명조(세리프)
  F('Playfair Display', '', '영문 세리프'), F('Abril Fatface', '', '영문 세리프'), F('Roboto Slab', '', '영문 세리프'), F('Cinzel', '', '영문 세리프'), F('Cormorant Garamond', '', '영문 세리프'), F('Libre Baskerville', '', '영문 세리프'),
  F('Merriweather', '', '영문 세리프'), F('Lora', '', '영문 세리프'), F('Crimson Text', '', '영문 세리프'), F('EB Garamond', '', '영문 세리프'), F('DM Serif Display', '', '영문 세리프'), F('Yeseva One', '', '영문 세리프'), F('Bodoni Moda', '', '영문 세리프'),
  // 영문 필기체·손글씨
  F('Pacifico', '', '영문 필기'), F('Lobster', '', '영문 필기'), F('Dancing Script', '', '영문 필기'), F('Caveat', '', '영문 필기'), F('Satisfy', '', '영문 필기'), F('Permanent Marker', '', '영문 필기'), F('Great Vibes', '', '영문 필기'),
  F('Sacramento', '', '영문 필기'), F('Allura', '', '영문 필기'), F('Parisienne', '', '영문 필기'), F('Courgette', '', '영문 필기'), F('Kaushan Script', '', '영문 필기'), F('Amatic SC', '', '영문 필기'), F('Indie Flower', '', '영문 필기'),
  F('Shadows Into Light', '', '영문 필기'), F('Gloria Hallelujah', '', '영문 필기'), F('Patrick Hand', '', '영문 필기'), F('Rock Salt', '', '영문 필기'), F('Handlee', '', '영문 필기'), F('Architects Daughter', '', '영문 필기'),
  // 레트로·테마
  F('Press Start 2P', '', '레트로·테마'), F('VT323', '', '레트로·테마'), F('Orbitron', '', '레트로·테마'), F('Audiowide', '', '레트로·테마'), F('Exo 2', '', '레트로·테마'), F('Rajdhani', '', '레트로·테마'), F('Share Tech Mono', '', '레트로·테마'),
  F('Special Elite', '', '레트로·테마'), F('Creepster', '', '레트로·테마'), F('Fascinate', '', '레트로·테마'), F('Faster One', '', '레트로·테마'), F('Rubik Glitch', '', '레트로·테마'), F('Syncopate', '', '레트로·테마'),
].map(([family, label, cat]) => ({ family, label: label || family, cat }));

export const FONTS = FONT_LIST.map(f => [f.family, f.label]);
// 가변 굵기를 확인한 글꼴 (이 글꼴들은 굵게(800)도 받아요)
export const FONT_WEIGHTS = ['Noto Sans KR', 'IBM Plex Sans KR', 'Montserrat', 'Playfair Display', 'Oswald', 'Gowun Dodum', 'Nanum Myeongjo', 'Orbit', 'Poppins', 'Inter', 'Raleway', 'Nanum Gothic', 'Gothic A1', 'Hahmlet', 'Roboto', 'Open Sans', 'Nunito', 'Rubik', 'Work Sans', 'DM Sans', 'Barlow', 'Josefin Sans', 'Manrope', 'Urbanist', 'Merriweather', 'Lora', 'Noto Serif KR'];
export const FONT_CATS = [...new Set(FONT_LIST.map(f => f.cat))];

const links = new Map();
// 글꼴 스타일시트를 필요할 때 한 번만 추가하고, 로딩이 끝나면 풀리는 약속(Promise)을 돌려줘요
export function loadFontCss(family) {
  if (links.has(family)) return links.get(family);
  const SPEC = { Sunflower: ':wght@500;700' };
  const href = 'https://fonts.googleapis.com/css2?family=' + family.replace(/ /g, '+') + (SPEC[family] || (FONT_WEIGHTS.includes(family) ? ':wght@400;800' : '')) + '&display=swap';
  const p = new Promise(res => {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href;
    l.onload = () => res(true); l.onerror = () => res(false);
    document.head.append(l);
    setTimeout(() => res(false), 8000);
  });
  links.set(family, p);
  return p;
}
