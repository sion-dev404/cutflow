// 필터 모음 (약 100종). 각 필터는 색 보정 값들의 조합이고, "강도"로 연하게/진하게 조절할 수 있어요.
import { defFilter } from './store.js';

// [id, 이름, 분류, 값]   값: brightness·contrast·saturate(100 기준) hue temp(−100~100) vignette grayscale sepia tint(0~100) tintColor fade grain blur
const F = (id, name, group, p) => ({ id, name, group, p });
export const FILTERS = [
  F('none', '원본', '기본', {}),
  F('vivid', '선명하게', '기본', { contrast: 120, saturate: 130 }), F('soft', '부드럽게', '기본', { contrast: 90, brightness: 105, blur: 0.6 }), F('bright', '밝게', '기본', { brightness: 120, contrast: 105 }),
  F('dark', '어둡게', '기본', { brightness: 82, contrast: 112 }), F('punch', '대비 강하게', '기본', { contrast: 150, saturate: 110 }), F('rich', '채도 높게', '기본', { saturate: 170 }), F('mute', '채도 낮게', '기본', { saturate: 60 }),
  F('clean', '깨끗하게', '기본', { brightness: 108, contrast: 108, saturate: 108 }), F('crisp', '쨍하게', '기본', { contrast: 135, saturate: 120, brightness: 104 }),

  F('cinema', '시네마틱', '영화', { contrast: 118, saturate: 88, temp: -12, vignette: 35 }), F('tealorange', '틸 앤 오렌지', '영화', { contrast: 115, saturate: 112, tint: 22, tintColor: '#00a6b2', temp: 18 }),
  F('bleach', '블리치 바이패스', '영화', { contrast: 145, saturate: 50, brightness: 98, grain: 22 }), F('warmfilm', '따뜻한 영화', '영화', { temp: 35, saturate: 95, contrast: 110, fade: 10 }), F('coolfilm', '차가운 영화', '영화', { temp: -35, saturate: 92, contrast: 112, vignette: 30 }),
  F('noir', '누아르', '영화', { grayscale: 100, contrast: 160, brightness: 90, vignette: 60 }), F('blockbuster', '블록버스터', '영화', { contrast: 125, saturate: 120, temp: -10, vignette: 30 }),
  F('romance', '로맨스', '영화', { brightness: 108, saturate: 105, temp: 15, tint: 16, tintColor: '#ff9fb8', fade: 10, blur: 0.6 }), F('thriller', '스릴러', '영화', { contrast: 135, saturate: 70, temp: -20, vignette: 50 }),
  F('western', '서부극', '영화', { sepia: 35, contrast: 115, temp: 35, saturate: 90, grain: 18 }), F('space', '우주', '영화', { hue: 10, contrast: 120, saturate: 110, temp: -25 }), F('fantasy', '판타지', '영화', { saturate: 130, brightness: 105, tint: 16, tintColor: '#9a6bff', blur: 0.5 }),
  F('docu', '다큐멘터리', '영화', { saturate: 85, contrast: 105, temp: 5, grain: 10 }), F('scifi', '사이파이', '영화', { contrast: 120, saturate: 90, tint: 24, tintColor: '#00e0ff', temp: -30 }),

  F('kodak', '코닥 골드', '필름', { temp: 30, saturate: 115, contrast: 108, grain: 25, fade: 8 }), F('portra', '포트라', '필름', { saturate: 95, brightness: 106, temp: 12, fade: 12, tint: 10, tintColor: '#ffc9a8' }),
  F('fuji', '후지', '필름', { saturate: 120, hue: -5, contrast: 108, tint: 10, tintColor: '#3fd0a0', grain: 14 }), F('ilford', '일포드 흑백', '필름', { grayscale: 100, contrast: 125, grain: 35 }),
  F('polaroid', '폴라로이드', '필름', { fade: 20, tint: 18, tintColor: '#ffd9a0', saturate: 90, vignette: 25 }), F('lomo', '로모', '필름', { contrast: 135, saturate: 140, vignette: 60, tint: 8, tintColor: '#ff5a00' }),
  F('cross', '크로스 프로세스', '필름', { hue: 20, saturate: 130, contrast: 125, tint: 14, tintColor: '#4dffb0' }), F('instant', '즉석 사진', '필름', { fade: 25, brightness: 106, saturate: 95, tint: 12, tintColor: '#ffe0b0' }),
  F('super8', '8mm 필름', '필름', { sepia: 20, grain: 45, vignette: 40, fade: 15 }), F('cinestill', '시네스틸', '필름', { temp: -10, saturate: 110, tint: 16, tintColor: '#ff4d4d', contrast: 112, grain: 20 }),
  F('slide', '슬라이드 필름', '필름', { saturate: 140, contrast: 125, brightness: 98 }), F('hifilm', '고감도 필름', '필름', { grain: 55, contrast: 120, saturate: 90 }),

  F('dream', '몽환', '분위기', { brightness: 112, saturate: 120, blur: 1.5, contrast: 90, tint: 12, tintColor: '#d9b3ff' }), F('cozy', '포근한', '분위기', { temp: 28, brightness: 106, saturate: 105, fade: 8 }),
  F('fresh', '청량한', '분위기', { temp: -20, brightness: 108, saturate: 115 }), F('pastel', '파스텔', '분위기', { brightness: 112, saturate: 65, contrast: 88 }), F('dawn', '새벽', '분위기', { temp: -25, brightness: 92, tint: 14, tintColor: '#6a7bff', vignette: 30 }),
  F('golden', '골든 아워', '분위기', { temp: 50, saturate: 125, brightness: 104, tint: 14, tintColor: '#ffb347' }), F('bluehour', '블루 아워', '분위기', { temp: -40, brightness: 90, tint: 18, tintColor: '#4a63ff' }),
  F('neonnight', '네온 나이트', '분위기', { saturate: 200, contrast: 125, hue: 15, vignette: 40 }), F('forest', '숲속', '분위기', { hue: 25, saturate: 115, temp: -8, tint: 10, tintColor: '#2f9e44' }),
  F('desert', '사막', '분위기', { temp: 40, saturate: 95, contrast: 110, tint: 12, tintColor: '#e0a060' }), F('winter', '겨울', '분위기', { temp: -35, saturate: 80, brightness: 108, fade: 10 }),
  F('fog', '안개', '분위기', { fade: 30, brightness: 110, contrast: 85, blur: 0.8 }), F('rainy', '비 오는 날', '분위기', { saturate: 70, temp: -20, contrast: 105, brightness: 92 }),
  F('sunny', '화창한 날', '분위기', { brightness: 110, saturate: 125, temp: 12, contrast: 108 }), F('moody', '무드', '분위기', { contrast: 125, saturate: 80, brightness: 92, vignette: 45, temp: -8 }),

  F('tint_red', '빨강 톤', '컬러', { tint: 55, tintColor: '#ff2d3d', saturate: 110 }), F('tint_orange', '주황 톤', '컬러', { tint: 55, tintColor: '#ff8a2d', saturate: 110 }), F('tint_yellow', '노랑 톤', '컬러', { tint: 55, tintColor: '#ffd92d', saturate: 110 }),
  F('tint_green', '초록 톤', '컬러', { tint: 55, tintColor: '#3ddc6a', saturate: 110 }), F('tint_teal', '청록 톤', '컬러', { tint: 55, tintColor: '#14c9c0', saturate: 110 }), F('tint_blue', '파랑 톤', '컬러', { tint: 55, tintColor: '#2d7bff', saturate: 110 }),
  F('tint_indigo', '남색 톤', '컬러', { tint: 55, tintColor: '#3a3dd6', saturate: 105 }), F('tint_purple', '보라 톤', '컬러', { tint: 55, tintColor: '#a04dff', saturate: 110 }), F('tint_pink', '분홍 톤', '컬러', { tint: 55, tintColor: '#ff6ac1', saturate: 110 }),
  F('tint_mono_blue', '푸른 흑백', '컬러', { grayscale: 100, tint: 60, tintColor: '#3a6bff' }), F('tint_mono_red', '붉은 흑백', '컬러', { grayscale: 100, tint: 60, tintColor: '#ff3a3a' }), F('tint_mono_green', '초록 흑백', '컬러', { grayscale: 100, tint: 60, tintColor: '#2fcf6a' }),

  F('bw', '흑백', '흑백', { grayscale: 100, contrast: 110 }), F('bw_hi', '고대비 흑백', '흑백', { grayscale: 100, contrast: 170, brightness: 95 }), F('bw_soft', '부드러운 흑백', '흑백', { grayscale: 100, contrast: 90, brightness: 108 }),
  F('bw_film', '필름 흑백', '흑백', { grayscale: 100, contrast: 120, grain: 40, vignette: 25 }), F('bw_fade', '바랜 흑백', '흑백', { grayscale: 100, fade: 30, brightness: 108 }), F('sepia', '세피아', '흑백', { sepia: 80, contrast: 105 }),
  F('sepia_deep', '진한 세피아', '흑백', { sepia: 100, contrast: 115, vignette: 35 }), F('blueprint', '청사진', '흑백', { grayscale: 100, tint: 70, tintColor: '#1e5fd6', contrast: 125 }),

  F('vintage', '빈티지', '빈티지', { sepia: 45, contrast: 110, saturate: 80, temp: 20, vignette: 30 }), F('y70', '70년대', '빈티지', { sepia: 25, temp: 30, saturate: 120, fade: 15, vignette: 30, grain: 15 }),
  F('y80', '80년대', '빈티지', { saturate: 140, hue: -10, tint: 12, tintColor: '#ff4fd8', contrast: 112 }), F('y90', '90년대 캠코더', '빈티지', { saturate: 85, contrast: 95, fade: 12, grain: 25 }),
  F('oldphoto', '오래된 사진', '빈티지', { sepia: 60, fade: 20, vignette: 40, grain: 20 }), F('yellowed', '누렇게', '빈티지', { sepia: 45, brightness: 105, fade: 10 }), F('faded', '빛바랜', '빈티지', { fade: 35, saturate: 60, contrast: 90 }),
  F('retropink', '레트로 핑크', '빈티지', { tint: 22, tintColor: '#ff7ad9', saturate: 110, fade: 10 }), F('retromint', '레트로 민트', '빈티지', { tint: 22, tintColor: '#4ae0c0', saturate: 105, fade: 10 }), F('cream', '크림', '빈티지', { tint: 20, tintColor: '#ffe9b0', fade: 15, brightness: 106 }),

  F('skin', '피부 화사', '인물·음식·풍경', { brightness: 108, saturate: 105, temp: 8, blur: 0.6, contrast: 96 }), F('portrait', '인물 선명', '인물·음식·풍경', { contrast: 112, saturate: 108, brightness: 104, vignette: 20 }),
  F('cooltone', '쿨톤 인물', '인물·음식·풍경', { temp: -15, brightness: 106, saturate: 100, fade: 6 }), F('warmtone', '웜톤 인물', '인물·음식·풍경', { temp: 20, brightness: 106, saturate: 105, fade: 6 }),
  F('food', '음식 맛있게', '인물·음식·풍경', { saturate: 135, temp: 18, contrast: 112, brightness: 104 }), F('landscape', '풍경 선명', '인물·음식·풍경', { saturate: 130, contrast: 115, brightness: 102 }),
  F('sky', '하늘 푸르게', '인물·음식·풍경', { temp: -15, saturate: 135, contrast: 112 }), F('flower', '꽃 화사', '인물·음식·풍경', { saturate: 140, brightness: 108, contrast: 104 }),
  F('citynight', '야경 보정', '인물·음식·풍경', { contrast: 125, saturate: 120, brightness: 108, vignette: 25 }), F('indoor', '실내 따뜻', '인물·음식·풍경', { temp: 25, brightness: 108, saturate: 100 }),

  F('insta', '인스타 클래식', 'SNS 감성', { contrast: 110, saturate: 110, brightness: 104, vignette: 15 }), F('cafe', '감성 카페', 'SNS 감성', { temp: 22, brightness: 104, saturate: 90, fade: 14, tint: 8, tintColor: '#ffc88a' }),
  F('filmcam', '필름 카메라', 'SNS 감성', { grain: 30, fade: 14, saturate: 95, tint: 8, tintColor: '#ffb980', vignette: 20 }), F('summersea', '여름 바다', 'SNS 감성', { temp: -12, saturate: 135, brightness: 108, tint: 10, tintColor: '#25c6ff' }),
  F('autumn', '가을 감성', 'SNS 감성', { temp: 35, saturate: 110, tint: 14, tintColor: '#ff8a2d', fade: 8 }), F('xmas', '크리스마스', 'SNS 감성', { saturate: 120, contrast: 112, tint: 10, tintColor: '#ff3a3a', vignette: 25 }),
  F('sakura', '벚꽃', 'SNS 감성', { brightness: 110, saturate: 105, tint: 18, tintColor: '#ffb3d1', fade: 12 }), F('street', '힙한 스트릿', 'SNS 감성', { contrast: 140, saturate: 85, grain: 25, vignette: 35 }),
  F('minimal', '미니멀 화이트', 'SNS 감성', { brightness: 115, saturate: 80, contrast: 95, fade: 15 }), F('highkey', '하이키', 'SNS 감성', { brightness: 122, contrast: 92, saturate: 90, fade: 10 }),
  F('lowkey', '로우키', 'SNS 감성', { brightness: 82, contrast: 135, saturate: 90, vignette: 45 }), F('glow', '글로우', 'SNS 감성', { brightness: 108, saturate: 115, blur: 1.2, contrast: 94 }),
];
export const FILTER_BY_ID = Object.fromEntries(FILTERS.map(f => [f.id, f]));
export const FILTER_GROUPS = [...new Set(FILTERS.map(f => f.group))];

// 프리셋을 강도(0~100)만큼 섞어서 필터 값으로
export function filterFromPreset(id, amt = 100) {
  const base = defFilter(), def = FILTER_BY_ID[id];
  if (!def || id === 'none') return base;
  const k = Math.max(0, Math.min(1.5, amt / 100));
  const out = { ...base };
  for (const [key, v] of Object.entries(def.p)) {
    if (key === 'tintColor') { out.tintColor = v; continue; }
    out[key] = base[key] + (v - base[key]) * k;
  }
  return out;
}
