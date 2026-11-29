// 소리 확장: 효과음 100여 종과 배경음악 36곡 (모두 기기에서 직접 합성 — 파일·저작권 걱정 없음)
// sounds.js의 합성 도구를 그대로 가져다 씀
import { prim, renderOffline } from './sounds.js';
const { tone, burst, kick, snare, hat, pad, mtof, rng } = prim;

const A = (id, name, cat, dur, build) => ({ id, name, cat, dur, build });
const T = (oc, o, f, t, dur, type = 'sine', vol = 0.3, f2, lp) => tone(oc, o, { f, f2, t, dur, type, vol, lp });
const N = (oc, o, t, dur, vol, type, f, f2, q) => burst(oc, o, { t, dur, vol, type, f, f2, q });
const arp = (oc, o, notes, step, dur, type, vol, t0 = 0) => notes.forEach((n, i) => T(oc, o, mtof(n), t0 + i * step, dur, type, vol));
const rep = (n, step, fn) => { for (let i = 0; i < n; i++) fn(i, i * step); };

export const SFX2 = [
  // ── 클릭·알림 ──
  A('tick', '톡', '클릭·알림', 0.12, (oc, o) => N(oc, o, 0, 0.012, 0.5, 'bandpass', 2600, undefined, 3)),
  A('click2', '딸깍 2', '클릭·알림', 0.2, (oc, o) => { N(oc, o, 0, 0.015, 0.5, 'highpass', 2500); N(oc, o, 0.07, 0.02, 0.35, 'highpass', 1800); }),
  A('toggleOn', '스위치 켜기', '클릭·알림', 0.3, (oc, o) => { T(oc, o, 600, 0, 0.06, 'square', 0.12); T(oc, o, 900, 0.06, 0.1, 'square', 0.12); }),
  A('toggleOff', '스위치 끄기', '클릭·알림', 0.3, (oc, o) => { T(oc, o, 900, 0, 0.06, 'square', 0.12); T(oc, o, 600, 0.06, 0.1, 'square', 0.12); }),
  A('bubblePop', '방울 터짐', '클릭·알림', 0.3, (oc, o) => T(oc, o, 400, 0, 0.08, 'sine', 0.5, 1400)),
  A('swipe', '화면 넘김', '클릭·알림', 0.4, (oc, o) => N(oc, o, 0, 0.25, 0.3, 'bandpass', 800, 3000, 1.2)),
  A('error', '오류 삑', '클릭·알림', 0.6, (oc, o) => { T(oc, o, 200, 0, 0.18, 'sawtooth', 0.18, undefined, 1200); T(oc, o, 160, 0.2, 0.25, 'sawtooth', 0.18, undefined, 1200); }),
  A('chime', '맑은 종소리', '클릭·알림', 1.8, (oc, o) => { [84, 88, 91].forEach((n, i) => T(oc, o, mtof(n), i * 0.1, 1.4, 'sine', 0.25)); }),
  A('warning', '경고음', '클릭·알림', 1, (oc, o) => rep(3, 0.3, (i, t) => T(oc, o, 740, t, 0.2, 'square', 0.12))),
  A('msgSent', '메시지 보냄', '클릭·알림', 0.5, (oc, o) => { T(oc, o, 500, 0, 0.1, 'sine', 0.3, 900); T(oc, o, 900, 0.09, 0.15, 'sine', 0.3, 1300); }),
  A('msgGet', '메시지 도착', '클릭·알림', 0.7, (oc, o) => { T(oc, o, mtof(79), 0, 0.12, 'sine', 0.3); T(oc, o, mtof(86), 0.11, 0.35, 'sine', 0.3); }),
  A('keyTap', '키보드 한 번', '클릭·알림', 0.15, (oc, o) => N(oc, o, 0, 0.025, 0.5, 'bandpass', 1800, undefined, 2)),
  A('enterKey', '엔터 키', '클릭·알림', 0.25, (oc, o) => { N(oc, o, 0, 0.03, 0.55, 'bandpass', 1500, undefined, 2); N(oc, o, 0.06, 0.05, 0.35, 'lowpass', 600); }),
  A('shutter2', '셔터 연사', '클릭·알림', 0.9, (oc, o) => rep(4, 0.18, (i, t) => { N(oc, o, t, 0.03, 0.6, 'highpass', 2000); N(oc, o, t + 0.07, 0.05, 0.4, 'highpass', 1200); })),
  A('focus', '카메라 초점', '클릭·알림', 0.7, (oc, o) => { T(oc, o, 1800, 0, 0.05, 'sine', 0.2); T(oc, o, 1800, 0.18, 0.05, 'sine', 0.2); N(oc, o, 0.4, 0.04, 0.4, 'highpass', 2500); }),
  // ── 휙·전환 ──
  A('whooshS', '짧은 휙', '휙·전환', 0.5, (oc, o) => N(oc, o, 0, 0.3, 0.5, 'bandpass', 500, 4000, 1.3)),
  A('whooshL', '긴 휙', '휙·전환', 1.4, (oc, o) => { N(oc, o, 0, 0.5, 0.3, 'bandpass', 300, 2500, 1.2); N(oc, o, 0.4, 0.9, 0.5, 'bandpass', 3000, 200, 1.2); }),
  A('swishUp', '위로 슉', '휙·전환', 0.6, (oc, o) => N(oc, o, 0, 0.45, 0.5, 'bandpass', 300, 5000, 1.5)),
  A('swishDown', '아래로 슉', '휙·전환', 0.6, (oc, o) => N(oc, o, 0, 0.45, 0.5, 'bandpass', 5000, 300, 1.5)),
  A('gust', '바람 한 줄기', '휙·전환', 1.6, (oc, o) => N(oc, o, 0, 1.4, 0.35, 'bandpass', 500, 900, 0.8)),
  A('riserT', '음정 상승', '휙·전환', 2.5, (oc, o) => { T(oc, o, 220, 0, 2.2, 'sawtooth', 0.1, 1760, 3500); T(oc, o, 330, 0, 2.2, 'sawtooth', 0.08, 2640, 3500); }),
  A('riserN', '노이즈 상승', '휙·전환', 2.5, (oc, o) => N(oc, o, 0, 2.3, 0.45, 'bandpass', 200, 7000, 2)),
  A('downlift', '하강음', '휙·전환', 2, (oc, o) => { T(oc, o, 1200, 0, 1.8, 'sawtooth', 0.12, 80, 2500); N(oc, o, 0, 1.8, 0.2, 'bandpass', 5000, 200, 1.5); }),
  A('revSwell', '역재생 스웰', '휙·전환', 2.2, (oc, o) => { N(oc, o, 0, 2, 0.4, 'lowpass', 200, 5000); T(oc, o, 90, 1.8, 0.35, 'sine', 0.5, 40); }),
  A('zap', '지직 전기', '휙·전환', 0.5, (oc, o) => { rep(8, 0.04, (i, t) => T(oc, o, 200 + ((i * 397) % 1800), t, 0.04, 'sawtooth', 0.15)); }),
  A('flyby', '지나가는 소리', '휙·전환', 1.2, (oc, o) => { N(oc, o, 0, 1.1, 0.4, 'bandpass', 400, 1500, 2); T(oc, o, 300, 0.2, 0.9, 'sawtooth', 0.08, 120, 1500); }),
  // ── 충격·타격 ──
  A('boom', '쿵 붐', '충격·타격', 1.6, (oc, o) => { kick(oc, o, 0, 1); T(oc, o, 60, 0, 1.2, 'sine', 0.6, 30); N(oc, o, 0, 0.8, 0.3, 'lowpass', 500, 80); }),
  A('impact', '묵직한 충돌', '충격·타격', 1.4, (oc, o) => { T(oc, o, 90, 0, 0.9, 'sine', 0.8, 35); N(oc, o, 0, 0.5, 0.5, 'lowpass', 1200, 100); N(oc, o, 0, 0.03, 0.6, 'highpass', 2000); }),
  A('punch', '펀치', '충격·타격', 0.4, (oc, o) => { T(oc, o, 140, 0, 0.12, 'sine', 0.8, 50); N(oc, o, 0, 0.1, 0.5, 'lowpass', 1500, 200); }),
  A('slap', '찰싹', '충격·타격', 0.3, (oc, o) => { N(oc, o, 0, 0.08, 0.7, 'bandpass', 2200, 900, 1); T(oc, o, 220, 0, 0.06, 'triangle', 0.3, 120); }),
  A('metalHit', '쇠 부딪힘', '충격·타격', 1.2, (oc, o) => { [2100, 3300, 4700].forEach((f, i) => T(oc, o, f, 0, 0.9 - i * 0.2, 'sine', 0.2 - i * 0.04)); N(oc, o, 0, 0.02, 0.5, 'highpass', 3000); }),
  A('thud', '털썩', '충격·타격', 0.5, (oc, o) => { T(oc, o, 110, 0, 0.2, 'sine', 0.7, 50); N(oc, o, 0, 0.12, 0.3, 'lowpass', 400); }),
  A('doorSlam', '문 쾅', '충격·타격', 1, (oc, o) => { T(oc, o, 80, 0, 0.5, 'sine', 0.7, 40); N(oc, o, 0, 0.25, 0.6, 'lowpass', 900, 150); N(oc, o, 0, 0.03, 0.5, 'highpass', 1800); }),
  A('crash', '와장창', '충격·타격', 1.6, (oc, o) => { N(oc, o, 0, 1.4, 0.5, 'highpass', 3000); rep(8, 0.07, (i, t) => T(oc, o, 2000 + ((i * 731) % 4000), t, 0.3, 'sine', 0.08)); }),
  A('stomp', '쿵쿵 발구르기', '충격·타격', 0.9, (oc, o) => { kick(oc, o, 0, 0.9); kick(oc, o, 0.4, 0.9); }),
  A('hammer', '망치질', '충격·타격', 0.5, (oc, o) => { N(oc, o, 0, 0.04, 0.7, 'highpass', 1500); T(oc, o, 900, 0, 0.3, 'sine', 0.2); T(oc, o, 150, 0, 0.12, 'sine', 0.5, 60); }),
  A('bassDrop', '베이스 드롭', '충격·타격', 2, (oc, o) => { T(oc, o, 180, 0, 1.8, 'sine', 0.8, 32); N(oc, o, 0, 0.3, 0.4, 'lowpass', 2000, 100); }),
  A('braam', '웅장한 한 방', '충격·타격', 2.4, (oc, o) => { [55, 58, 62].forEach(n => T(oc, o, mtof(n), 0, 2, 'sawtooth', 0.14, undefined, 700)); kick(oc, o, 0, 1); N(oc, o, 0, 1.5, 0.15, 'lowpass', 700); }),
  // ── 게임·8비트 ──
  A('powerUp', '파워 업', '게임·8비트', 0.8, (oc, o) => arp(oc, o, [60, 64, 67, 72, 76], 0.07, 0.12, 'square', 0.14)),
  A('powerDown', '파워 다운', '게임·8비트', 0.8, (oc, o) => arp(oc, o, [76, 72, 67, 64, 60], 0.08, 0.14, 'square', 0.14)),
  A('jump', '점프', '게임·8비트', 0.4, (oc, o) => T(oc, o, 280, 0, 0.25, 'square', 0.18, 900)),
  A('laser2', '레이저 연발', '게임·8비트', 0.8, (oc, o) => rep(3, 0.2, (i, t) => T(oc, o, 1500, t, 0.15, 'sawtooth', 0.14, 200))),
  A('expl8', '8비트 폭발', '게임·8비트', 1, (oc, o) => { N(oc, o, 0, 0.9, 0.5, 'lowpass', 3000, 100); T(oc, o, 90, 0, 0.5, 'square', 0.2, 30); }),
  A('blip', '삑', '게임·8비트', 0.2, (oc, o) => T(oc, o, 1100, 0, 0.07, 'square', 0.16)),
  A('select', '메뉴 선택', '게임·8비트', 0.3, (oc, o) => { T(oc, o, 700, 0, 0.05, 'square', 0.14); T(oc, o, 1050, 0.05, 0.1, 'square', 0.14); }),
  A('gameOver', '게임 오버', '게임·8비트', 1.8, (oc, o) => arp(oc, o, [67, 64, 60, 55, 48], 0.3, 0.3, 'square', 0.14)),
  A('levelUp', '레벨 업', '게임·8비트', 1.2, (oc, o) => arp(oc, o, [60, 64, 67, 72, 67, 72, 76, 84], 0.09, 0.14, 'square', 0.14)),
  A('hit8', '8비트 타격', '게임·8비트', 0.3, (oc, o) => { N(oc, o, 0, 0.12, 0.5, 'bandpass', 1500, 400, 1); T(oc, o, 220, 0, 0.1, 'square', 0.2, 80); }),
  A('pickup', '아이템 획득', '게임·8비트', 0.5, (oc, o) => { T(oc, o, 880, 0, 0.07, 'square', 0.15); T(oc, o, 1320, 0.07, 0.2, 'square', 0.15); }),
  A('coinRun', '코인 와르르', '게임·8비트', 1.2, (oc, o) => rep(8, 0.1, (i, t) => { T(oc, o, 988, t, 0.05, 'square', 0.1); T(oc, o, 1319, t + 0.05, 0.15, 'square', 0.1); })),
  // ── 코믹 ──
  A('boing2', '띠용 2', '코믹', 0.9, (oc, o) => { T(oc, o, 150, 0, 0.7, 'triangle', 0.4, 700); T(oc, o, 160, 0.1, 0.6, 'sine', 0.2, 500); }),
  A('slideUp', '슬라이드 휘슬 ↑', '코믹', 1, (oc, o) => T(oc, o, 300, 0, 0.9, 'sine', 0.3, 2400)),
  A('slideDown', '슬라이드 휘슬 ↓', '코믹', 1, (oc, o) => T(oc, o, 2400, 0, 0.9, 'sine', 0.3, 250)),
  A('bonk', '딱! 보잉', '코믹', 0.7, (oc, o) => { T(oc, o, 600, 0, 0.1, 'triangle', 0.5, 200); T(oc, o, 300, 0.06, 0.5, 'sine', 0.3, 120); }),
  A('squeak', '삑 삑', '코믹', 0.5, (oc, o) => { T(oc, o, 1500, 0, 0.1, 'sine', 0.25, 2500); T(oc, o, 1800, 0.14, 0.1, 'sine', 0.25, 2800); }),
  A('cartoonRun', '후다다닥', '코믹', 1.2, (oc, o) => rep(18, 0.06, (i, t) => N(oc, o, t, 0.03, 0.4, 'bandpass', 900 + (i % 2) * 700, undefined, 3))),
  A('splat', '철퍼덕', '코믹', 0.6, (oc, o) => { N(oc, o, 0, 0.25, 0.5, 'lowpass', 1200, 200); T(oc, o, 200, 0, 0.2, 'sine', 0.4, 60); }),
  A('wahwah', '실망 뿌뿌', '코믹', 2.2, (oc, o) => { [[58, 0], [57, 0.5], [56, 1], [55, 1.5]].forEach(([n, t], i) => T(oc, o, mtof(n), t, i === 3 ? 0.7 : 0.45, 'sawtooth', 0.18, mtof(n - 1), 900)); }),
  A('scratch', '레코드 스크래치', '코믹', 0.7, (oc, o) => { N(oc, o, 0, 0.3, 0.5, 'bandpass', 1200, 3000, 3); N(oc, o, 0.25, 0.3, 0.5, 'bandpass', 3000, 700, 3); }),
  A('ding2', '띵동', '코믹', 1.2, (oc, o) => { T(oc, o, mtof(88), 0, 0.5, 'sine', 0.3); T(oc, o, mtof(84), 0.4, 0.8, 'sine', 0.3); }),
  A('sparkleUp', '반짝 올라가기', '코믹', 1, (oc, o) => arp(oc, o, [84, 88, 91, 96, 100], 0.08, 0.3, 'sine', 0.12)),
  A('cuckoo', '뻐꾹', '코믹', 1.4, (oc, o) => { T(oc, o, 880, 0, 0.28, 'sine', 0.3); T(oc, o, 698, 0.32, 0.5, 'sine', 0.3); }),
  // ── 자연 ──
  A('rainL', '빗소리', '자연', 4, (oc, o) => { N(oc, o, 0, 3.9, 0.35, 'highpass', 3500); N(oc, o, 0, 3.9, 0.2, 'bandpass', 1500, undefined, 0.5); }),
  A('thunderR', '천둥 우르릉', '자연', 3.5, (oc, o) => { N(oc, o, 0, 3.2, 0.7, 'lowpass', 300, 60); T(oc, o, 50, 0.2, 2.8, 'sine', 0.5, 30); }),
  A('windL', '바람 소리', '자연', 4, (oc, o) => { N(oc, o, 0, 3.9, 0.4, 'bandpass', 600, 800, 0.9); }),
  A('waves', '파도 소리', '자연', 5, (oc, o) => rep(2, 2.4, (i, t) => { N(oc, o, t, 1.2, 0.2, 'lowpass', 200, 2500); N(oc, o, t + 1.1, 1.3, 0.35, 'lowpass', 2500, 200); })),
  A('fireCrack', '모닥불 타닥', '자연', 3, (oc, o) => { N(oc, o, 0, 2.9, 0.1, 'lowpass', 900); const r = rng(5); for (let t = 0; t < 2.8; t += 0.05 + r() * 0.25) N(oc, o, t, 0.02, 0.4 + r() * 0.3, 'bandpass', 1500 + r() * 3000, undefined, 3); }),
  A('stream', '시냇물', '자연', 4, (oc, o) => { N(oc, o, 0, 3.9, 0.3, 'bandpass', 2200, undefined, 0.4); const r = rng(9); for (let t = 0; t < 3.8; t += 0.06 + r() * 0.1) T(oc, o, 700 + r() * 1800, t, 0.05, 'sine', 0.05); }),
  A('birds', '새 지저귐', '자연', 3, (oc, o) => { const r = rng(3); for (let k = 0; k < 6; k++) { const t0 = k * 0.45 + r() * 0.2; for (let i = 0; i < 3; i++) T(oc, o, 2800 + r() * 1800, t0 + i * 0.07, 0.07, 'sine', 0.12, 3400 + r() * 1200); } }),
  A('crickets', '귀뚜라미', '자연', 3, (oc, o) => rep(12, 0.22, (i, t) => rep(3, 0.04, (j, tt) => T(oc, o, 4300, t + tt, 0.025, 'sine', 0.1)))),
  A('drip', '물방울 똑', '자연', 1.2, (oc, o) => { T(oc, o, 1800, 0, 0.08, 'sine', 0.35, 900); T(oc, o, 1500, 0.5, 0.08, 'sine', 0.25, 800); }),
  A('bubbling', '보글보글', '자연', 2.5, (oc, o) => { const r = rng(11); for (let t = 0; t < 2.3; t += 0.05 + r() * 0.12) T(oc, o, 250 + r() * 500, t, 0.07, 'sine', 0.2, 500 + r() * 800); }),
  // ── SF·기계 ──
  A('scan', '스캔 삐빅', '효과·기계', 1.4, (oc, o) => rep(6, 0.2, (i, t) => T(oc, o, 1200 + i * 120, t, 0.08, 'square', 0.1))),
  A('hologram', '홀로그램', '효과·기계', 1.4, (oc, o) => { T(oc, o, 400, 0, 1.2, 'sine', 0.18, 1800); T(oc, o, 600, 0.1, 1.1, 'triangle', 0.1, 2400); N(oc, o, 0, 1.2, 0.1, 'bandpass', 3000, undefined, 3); }),
  A('teleport', '순간이동', '효과·기계', 1.4, (oc, o) => { T(oc, o, 200, 0, 0.5, 'sine', 0.3, 2000); T(oc, o, 2000, 0.5, 0.7, 'sine', 0.2, 100); N(oc, o, 0.4, 0.5, 0.3, 'bandpass', 4000, 500, 2); }),
  A('boot', '컴퓨터 부팅', '효과·기계', 2, (oc, o) => arp(oc, o, [60, 67, 72, 76, 79, 84], 0.18, 0.4, 'triangle', 0.14)),
  A('dataStream', '데이터 전송', '효과·기계', 1.6, (oc, o) => { const r = rng(21); for (let t = 0; t < 1.5; t += 0.03) T(oc, o, 800 + Math.floor(r() * 8) * 300, t, 0.025, 'square', 0.06); }),
  A('ping', '레이더 핑', '효과·기계', 1.6, (oc, o) => T(oc, o, 1500, 0, 1.4, 'sine', 0.3)),
  A('siren', '사이렌', '효과·기계', 3, (oc, o) => rep(3, 1, (i, t) => { T(oc, o, 600, t, 0.5, 'sawtooth', 0.12, 1000, 2500); T(oc, o, 1000, t + 0.5, 0.5, 'sawtooth', 0.12, 600, 2500); })),
  A('engine', '엔진 소리', '효과·기계', 3, (oc, o) => { T(oc, o, 60, 0, 2.8, 'sawtooth', 0.2, 110, 400); T(oc, o, 90, 0, 2.8, 'square', 0.08, 165, 500); }),
  A('charge', '에너지 충전', '효과·기계', 1.8, (oc, o) => { T(oc, o, 150, 0, 1.6, 'sawtooth', 0.1, 1800, 3000); T(oc, o, 300, 0, 1.6, 'sine', 0.2, 2400); }),
  A('shield', '보호막', '효과·기계', 1, (oc, o) => { T(oc, o, 500, 0, 0.8, 'sine', 0.2, 1500); T(oc, o, 752, 0, 0.8, 'sine', 0.1, 2250); N(oc, o, 0, 0.5, 0.1, 'bandpass', 5000, 1500, 2); }),
  A('motor', '기계 작동', '효과·기계', 2, (oc, o) => rep(16, 0.12, (i, t) => { N(oc, o, t, 0.05, 0.3, 'lowpass', 600 + (i % 4) * 300); })),
  // ── 사람·생활 ──
  A('applause', '박수 갈채', '사람·생활', 3.5, (oc, o) => { const r = rng(2); for (let t = 0; t < 3.2; t += 0.015 + r() * 0.03) N(oc, o, t, 0.03, 0.2 * (1 - t / 4), 'bandpass', 1200 + r() * 2500, undefined, 0.8); }),
  A('crowd', '사람들 웅성', '사람·생활', 4, (oc, o) => { N(oc, o, 0, 3.9, 0.3, 'bandpass', 500, undefined, 0.5); N(oc, o, 0, 3.9, 0.2, 'bandpass', 1200, undefined, 0.6); }),
  A('heartbeat2', '빠른 심장박동', '사람·생활', 2.4, (oc, o) => rep(6, 0.4, (i, t) => { T(oc, o, 70, t, 0.15, 'sine', 0.9, 40); T(oc, o, 70, t + 0.16, 0.15, 'sine', 0.6, 40); })),
  A('footsteps', '발소리', '사람·생활', 2.4, (oc, o) => rep(6, 0.4, (i, t) => { N(oc, o, t, 0.07, 0.45, 'lowpass', 500 + (i % 2) * 150); T(oc, o, 90, t, 0.07, 'sine', 0.3, 60); })),
  A('running', '달리는 발소리', '사람·생활', 2, (oc, o) => rep(10, 0.18, (i, t) => N(oc, o, t, 0.05, 0.4, 'lowpass', 700 + (i % 2) * 200))),
  A('snap', '손가락 튕김', '사람·생활', 0.3, (oc, o) => { N(oc, o, 0, 0.03, 0.7, 'bandpass', 2800, undefined, 4); T(oc, o, 1500, 0, 0.04, 'sine', 0.2, 900); }),
  A('whistle', '휘파람', '사람·생활', 1, (oc, o) => { T(oc, o, 1800, 0, 0.5, 'sine', 0.25, 2600); T(oc, o, 2600, 0.5, 0.4, 'sine', 0.2, 2200); }),
  A('knock', '노크', '사람·생활', 1, (oc, o) => rep(3, 0.2, (i, t) => { T(oc, o, 160, t, 0.08, 'sine', 0.7, 100); N(oc, o, t, 0.04, 0.4, 'lowpass', 900); })),
  A('doorCreak', '문 삐걱', '사람·생활', 1.6, (oc, o) => { T(oc, o, 300, 0, 1.4, 'sawtooth', 0.1, 600, 1200); T(oc, o, 310, 0, 1.4, 'sawtooth', 0.08, 640, 1200); }),
  A('glass', '유리잔 챙', '사람·생활', 1.2, (oc, o) => { [3000, 4200, 5600].forEach((f, i) => T(oc, o, f, 0, 0.9 - i * 0.2, 'sine', 0.14)); }),
  A('cashReg', '계산대 딩', '사람·생활', 1.4, (oc, o) => { N(oc, o, 0, 0.05, 0.5, 'highpass', 2500); T(oc, o, 2400, 0.1, 0.9, 'sine', 0.2); T(oc, o, 3200, 0.1, 0.8, 'sine', 0.12); }),
  A('bellSvc', '호출 벨', '사람·생활', 1.2, (oc, o) => { T(oc, o, 2200, 0, 1, 'sine', 0.25); T(oc, o, 4400, 0, 0.6, 'sine', 0.08); }),
  A('clockTick', '시계 초침', '사람·생활', 2.5, (oc, o) => rep(5, 0.5, (i, t) => N(oc, o, t, 0.02, 0.5, 'bandpass', i % 2 ? 1800 : 2400, undefined, 4))),
  A('alarmClock', '알람 시계', '사람·생활', 2.4, (oc, o) => rep(12, 0.2, (i, t) => T(oc, o, 2300, t, 0.08, 'square', 0.1))),
  // ── 음악 스팅어 ──
  A('stingWin', '승리 팡파르', '음악 스팅어', 2, (oc, o) => { arp(oc, o, [67, 72, 76, 79], 0.12, 0.2, 'sawtooth', 0.12); [72, 76, 79, 84].forEach(n => T(oc, o, mtof(n), 0.55, 1.2, 'sawtooth', 0.1, undefined, 2500)); }),
  A('stingFail', '실패 스팅어', '음악 스팅어', 2, (oc, o) => { arp(oc, o, [64, 62, 59, 55], 0.22, 0.35, 'triangle', 0.2); }),
  A('stingSus', '긴장 스팅어', '음악 스팅어', 2.5, (oc, o) => { [49, 52, 55].forEach(n => T(oc, o, mtof(n), 0, 2.2, 'sawtooth', 0.1, mtof(n - 0.3), 600)); T(oc, o, 1500, 1, 1.2, 'sine', 0.06, 2500); }),
  A('drumHit', '드럼 한 방', '음악 스팅어', 1.2, (oc, o) => { kick(oc, o, 0, 1); snare(oc, o, 0, 0.5); N(oc, o, 0, 0.8, 0.2, 'highpass', 4000); }),
  A('cymbal', '심벌 크래시', '음악 스팅어', 2.5, (oc, o) => { N(oc, o, 0, 2.3, 0.35, 'highpass', 5000); N(oc, o, 0, 1.2, 0.2, 'bandpass', 8000, undefined, 1); }),
  A('cymSwell', '심벌 스웰', '음악 스팅어', 2.5, (oc, o) => { N(oc, o, 0, 2.3, 0.3, 'highpass', 4500, 9000); }),
  A('orchHit', '오케스트라 히트', '음악 스팅어', 1.6, (oc, o) => { [48, 55, 60, 64, 67].forEach(n => T(oc, o, mtof(n), 0, 1.2, 'sawtooth', 0.1, undefined, 2200)); kick(oc, o, 0, 0.8); }),
  A('harp', '하프 글리산도', '음악 스팅어', 2, (oc, o) => arp(oc, o, [60, 64, 67, 72, 76, 79, 84, 88, 91], 0.07, 1.0, 'sine', 0.14)),
  A('bell2', '교회 종', '음악 스팅어', 3, (oc, o) => { [220, 440, 553, 660, 880].forEach((f, i) => T(oc, o, f, 0, 2.6 - i * 0.3, 'sine', 0.2 - i * 0.025)); }),
  A('xmasBell', '썰매 방울', '음악 스팅어', 1.8, (oc, o) => rep(10, 0.1, (i, t) => { T(oc, o, 3500 + (i % 3) * 300, t, 0.1, 'sine', 0.1); T(oc, o, 5200, t, 0.08, 'sine', 0.05); })),
  A('tension', '공포 드론', '음악 스팅어', 4, (oc, o) => { T(oc, o, 55, 0, 3.8, 'sawtooth', 0.12, 52, 400); T(oc, o, 58, 0, 3.8, 'sawtooth', 0.1, 55, 400); T(oc, o, 1800, 1.5, 2, 'sine', 0.04, 2300); }),
];
export const SFX2_CATS = [...new Set(SFX2.map(s => s.cat))];

// ───────────── 배경음악 36곡: 데이터로 정의 ─────────────
// bpm, beats(한 마디 박 수), prog(코드 진행: 근음 MIDI 번호들, type: maj|min|dom), drums, bass, pad, lead, arp
const M = (root, type) => ({ maj: [0, 4, 7, 11], min: [0, 3, 7, 10], dom: [0, 4, 7, 10], sus: [0, 5, 7, 10], dim: [0, 3, 6, 9] }[type].map(i => root + i));
const C = (...xs) => xs.map(([r, t]) => M(r, t));
const B = (id, name, cat, desc, cfg) => ({ id, name, cat, desc, cfg });
export const BGM2 = [
  B('gradmarch', '졸업식 행진곡', '졸업·감동', '희망차게 걸어 나가는 졸업식', { bpm: 92, prog: C([60, 'maj'], [65, 'maj'], [67, 'dom'], [60, 'maj']), drums: 'march', bass: 'root', pad: { type: 'triangle', cut: 2000, vol: 0.04 }, arp: { type: 'sine', vol: 0.12, rate: 0.5, oct: 12, pluck: true }, lead: { type: 'triangle', vol: 0.08, density: 0.5, oct: 12 } }),
  B('gradpiano', '졸업 감동 피아노', '졸업·감동', '눈물 나게 따뜻한 피아노', { bpm: 68, prog: C([62, 'maj'], [59, 'min'], [67, 'maj'], [64, 'min']), drums: 'none', bass: 'sub', pad: { type: 'triangle', cut: 1600, vol: 0.045 }, arp: { type: 'sine', vol: 0.15, rate: 1, oct: 0, pluck: true } }),
  B('gradalbum', '추억 앨범', '졸업·감동', '사진을 넘겨 보는 따뜻한 오후', { bpm: 86, prog: C([60, 'maj'], [57, 'min'], [65, 'maj'], [67, 'dom']), drums: 'half', bass: 'root', pad: { type: 'triangle', cut: 1800, vol: 0.035 }, arp: { type: 'triangle', vol: 0.12, rate: 0.5, oct: 0, pluck: true } }),
  B('summerpop', '썸머 팝', '밝고 경쾌', '청량한 여름 느낌', { bpm: 122, prog: C([60, 'maj'], [67, 'maj'], [69, 'min'], [65, 'maj']), drums: 'four', bass: 'eighth', pad: { type: 'sawtooth', cut: 1800, vol: 0.03 }, arp: { type: 'triangle', vol: 0.1, rate: 0.5, oct: 12 } }),
  B('futurepop', '퓨처 팝', '밝고 경쾌', '반짝이는 신스 팝', { bpm: 112, prog: C([65, 'maj'], [62, 'min'], [67, 'sus'], [60, 'maj']), drums: 'four', bass: 'offbeat', pad: { type: 'square', cut: 1400, vol: 0.025 }, arp: { type: 'sawtooth', vol: 0.05, rate: 0.25, oct: 12, lp: 3500 } }),
  B('acoustic', '어쿠스틱 데이', '밝고 경쾌', '기타 스트럼 느낌', { bpm: 104, prog: C([62, 'maj'], [67, 'maj'], [64, 'min'], [67, 'dom']), drums: 'half', bass: 'root', pad: { type: 'triangle', cut: 1500, vol: 0.03 }, arp: { type: 'triangle', vol: 0.13, rate: 0.5, oct: 0, pluck: true } }),
  B('ukulele', '우쿨렐레 산책', '밝고 경쾌', '가볍게 걷는 기분', { bpm: 112, prog: C([60, 'maj'], [65, 'maj'], [67, 'dom'], [60, 'maj']), drums: 'half', bass: 'root', pad: { type: 'sine', cut: 1500, vol: 0.02 }, arp: { type: 'sine', vol: 0.16, rate: 0.5, oct: 12, pluck: true } }),
  B('vlog2', '신나는 브이로그', '밝고 경쾌', '리듬감 있는 일상', { bpm: 128, prog: C([64, 'min'], [60, 'maj'], [67, 'maj'], [62, 'maj']), drums: 'four', bass: 'eighth', pad: { type: 'sawtooth', cut: 1600, vol: 0.03 }, lead: { type: 'square', vol: 0.04, density: 0.6, oct: 12 } }),
  B('kids', '키즈 동요풍', '밝고 경쾌', '귀엽고 단순한 멜로디', { bpm: 116, prog: C([60, 'maj'], [65, 'maj'], [60, 'maj'], [67, 'dom']), drums: 'march', bass: 'root', pad: { type: 'triangle', cut: 1800, vol: 0.02 }, lead: { type: 'triangle', vol: 0.1, density: 0.7, oct: 12 } }),
  B('marching', '응원 행진곡', '밝고 경쾌', '운동회·응원', { bpm: 120, prog: C([60, 'maj'], [65, 'maj'], [67, 'dom'], [60, 'maj']), drums: 'march', bass: 'root', pad: { type: 'sawtooth', cut: 1500, vol: 0.035 }, lead: { type: 'square', vol: 0.05, density: 0.7, oct: 12 } }),
  B('piano', '피아노 서정', '잔잔·감성', '조용히 흐르는 피아노', { bpm: 72, prog: C([60, 'maj'], [57, 'min'], [53, 'maj'], [55, 'dom']), drums: 'none', bass: 'none', pad: { type: 'sine', cut: 2000, vol: 0.03 }, arp: { type: 'sine', vol: 0.16, rate: 1, oct: 0, pluck: true } }),
  B('musicbox', '오르골', '잔잔·감성', '맑고 따뜻한 오르골', { bpm: 84, prog: C([72, 'maj'], [69, 'min'], [65, 'maj'], [67, 'dom']), drums: 'none', bass: 'none', pad: { type: 'sine', cut: 2500, vol: 0.015 }, arp: { type: 'sine', vol: 0.16, rate: 0.5, oct: 12, pluck: true } }),
  B('minimal', '미니멀 앰비언트', '잔잔·감성', '아주 조용한 배경', { bpm: 60, prog: C([57, 'min'], [53, 'maj'], [60, 'maj'], [55, 'dom']), drums: 'none', bass: 'none', pad: { type: 'sine', cut: 1200, vol: 0.05 }, lead: { type: 'sine', vol: 0.05, density: 0.25, oct: 12 } }),
  B('meditate', '명상', '잔잔·감성', '느리고 깊은 숨', { bpm: 54, prog: C([50, 'sus'], [55, 'maj'], [50, 'sus'], [57, 'min']), drums: 'none', bass: 'sub', pad: { type: 'triangle', cut: 900, vol: 0.06 } }),
  B('dawn', '새벽 감성', '잔잔·감성', '몽글몽글한 새벽', { bpm: 76, prog: C([62, 'min'], [58, 'maj'], [65, 'maj'], [60, 'maj']), drums: 'half', bass: 'sub', pad: { type: 'triangle', cut: 1000, vol: 0.05 }, arp: { type: 'sine', vol: 0.08, rate: 1, oct: 12, pluck: true } }),
  B('rainpiano', '비 오는 날 피아노', '잔잔·감성', '차분한 우울', { bpm: 66, prog: C([57, 'min'], [53, 'maj'], [60, 'maj'], [55, 'dom']), drums: 'none', bass: 'none', pad: { type: 'sine', cut: 1500, vol: 0.03 }, arp: { type: 'sine', vol: 0.15, rate: 1, oct: 0, pluck: true } }),
  B('waltz', '로맨틱 왈츠', '잔잔·감성', '3박자 우아함', { bpm: 96, beats: 3, prog: C([60, 'maj'], [57, 'min'], [62, 'min'], [67, 'dom']), drums: 'waltz', bass: 'root', pad: { type: 'triangle', cut: 1800, vol: 0.035 }, arp: { type: 'sine', vol: 0.12, rate: 1, oct: 12, pluck: true } }),
  B('trap', '트랩 비트', '힙합·전자', '808 베이스 트랩', { bpm: 140, prog: C([57, 'min'], [53, 'maj'], [55, 'maj'], [52, 'min']), drums: 'trap', bass: 'sub', pad: { type: 'sawtooth', cut: 700, vol: 0.025 }, arp: { type: 'square', vol: 0.04, rate: 0.5, oct: 12, lp: 2500 } }),
  B('boombap', '붐뱁 힙합', '힙합·전자', '올드스쿨 드럼', { bpm: 90, prog: C([60, 'min'], [56, 'maj'], [58, 'maj'], [55, 'min']), drums: 'boombap', bass: 'walk', pad: { type: 'triangle', cut: 900, vol: 0.04 }, arp: { type: 'sine', vol: 0.1, rate: 1, oct: 12, pluck: true } }),
  B('house', '하우스 클럽', '힙합·전자', '4박자 클럽 리듬', { bpm: 124, prog: C([57, 'min'], [53, 'maj'], [60, 'maj'], [55, 'maj']), drums: 'house', bass: 'offbeat', pad: { type: 'sawtooth', cut: 1500, vol: 0.03 }, arp: { type: 'square', vol: 0.045, rate: 0.5, oct: 12, lp: 3000 } }),
  B('synth80', '신스웨이브', '힙합·전자', '80년대 네온 드라이브', { bpm: 108, prog: C([57, 'min'], [53, 'maj'], [60, 'maj'], [55, 'maj']), drums: 'four', bass: 'eighth', pad: { type: 'sawtooth', cut: 1200, vol: 0.05 }, arp: { type: 'sawtooth', vol: 0.05, rate: 0.5, oct: 12, lp: 3000 } }),
  B('edm', 'EDM 빌드업', '힙합·전자', '점점 고조되는 전자음', { bpm: 128, prog: C([60, 'min'], [56, 'maj'], [63, 'maj'], [58, 'maj']), drums: 'house', bass: 'eighth', pad: { type: 'sawtooth', cut: 2200, vol: 0.04 }, lead: { type: 'sawtooth', vol: 0.045, density: 0.8, oct: 12 }, riser: true }),
  B('dnb', '드럼 앤 베이스', '힙합·전자', '빠른 브레이크비트', { bpm: 172, prog: C([57, 'min'], [53, 'maj'], [55, 'maj'], [52, 'min']), drums: 'dnb', bass: 'sub', pad: { type: 'sawtooth', cut: 800, vol: 0.03 } }),
  B('chillsynth', '칠 신스', '힙합·전자', '여유로운 신스', { bpm: 88, prog: C([62, 'maj'], [59, 'min'], [64, 'min'], [55, 'maj']), drums: 'half', bass: 'sub', pad: { type: 'sawtooth', cut: 900, vol: 0.05 }, arp: { type: 'triangle', vol: 0.07, rate: 0.5, oct: 12, pluck: true } }),
  B('orchestra', '웅장한 오케스트라', '영화·드라마', '장엄한 서사', { bpm: 84, prog: C([50, 'min'], [46, 'maj'], [48, 'maj'], [45, 'maj']), drums: 'epic', bass: 'sub', pad: { type: 'sawtooth', cut: 1800, vol: 0.05 }, lead: { type: 'sawtooth', vol: 0.035, density: 0.3, oct: 12, lp: 2500 } }),
  B('darkcinema', '다크 시네마', '영화·드라마', '무겁고 어두운', { bpm: 70, prog: C([45, 'min'], [41, 'maj'], [43, 'dom'], [40, 'min']), drums: 'epic', bass: 'sub', pad: { type: 'sawtooth', cut: 700, vol: 0.06 } }),
  B('mystery', '미스터리 탐정', '영화·드라마', '호기심 가득한 추리', { bpm: 100, prog: C([57, 'min'], [57, 'min'], [58, 'maj'], [56, 'dim']), drums: 'half', bass: 'walk', pad: { type: 'triangle', cut: 900, vol: 0.04 }, lead: { type: 'triangle', vol: 0.07, density: 0.35, oct: 12 } }),
  B('horror', '공포 드론', '영화·드라마', '소름 돋는 긴장', { bpm: 60, prog: C([40, 'dim'], [41, 'min'], [40, 'dim'], [39, 'min']), drums: 'none', bass: 'sub', pad: { type: 'sawtooth', cut: 500, vol: 0.07 }, lead: { type: 'sine', vol: 0.03, density: 0.2, oct: 24 } }),
  B('hero', '영웅 서사', '영화·드라마', '벅찬 감동', { bpm: 96, prog: C([60, 'maj'], [67, 'maj'], [57, 'min'], [65, 'maj']), drums: 'epic', bass: 'eighth', pad: { type: 'sawtooth', cut: 2000, vol: 0.05 }, lead: { type: 'sawtooth', vol: 0.04, density: 0.5, oct: 12, lp: 3000 } }),
  B('docu', '다큐 서정', '영화·드라마', '차분한 다큐멘터리', { bpm: 78, prog: C([62, 'maj'], [59, 'min'], [67, 'maj'], [64, 'min']), drums: 'none', bass: 'sub', pad: { type: 'triangle', cut: 1300, vol: 0.05 }, arp: { type: 'sine', vol: 0.1, rate: 1, oct: 12, pluck: true } }),
  B('sport', '스포츠 하이라이트', '영화·드라마', '박진감 넘치는', { bpm: 138, prog: C([64, 'min'], [60, 'maj'], [67, 'maj'], [62, 'maj']), drums: 'four', bass: 'eighth', pad: { type: 'sawtooth', cut: 2200, vol: 0.04 }, lead: { type: 'square', vol: 0.04, density: 0.8, oct: 12 } }),
  B('chiptune2', '칩튠 어드벤처', '레트로·게임', '모험의 시작', { bpm: 150, prog: C([57, 'min'], [53, 'maj'], [60, 'maj'], [55, 'maj']), drums: 'four', bass: 'eighth', pad: { type: 'square', cut: 3000, vol: 0.015 }, lead: { type: 'square', vol: 0.06, density: 0.85, oct: 12 } }),
  B('boss', '보스전', '레트로·게임', '긴박한 전투', { bpm: 160, prog: C([52, 'min'], [53, 'maj'], [52, 'min'], [47, 'dom']), drums: 'dnb', bass: 'eighth', pad: { type: 'sawtooth', cut: 1500, vol: 0.03 }, lead: { type: 'square', vol: 0.06, density: 0.9, oct: 12 } }),
  B('arcade2', '아케이드', '레트로·게임', '오락실 분위기', { bpm: 136, prog: C([60, 'maj'], [65, 'maj'], [62, 'min'], [67, 'maj']), drums: 'four', bass: 'offbeat', pad: { type: 'square', cut: 2500, vol: 0.02 }, lead: { type: 'square', vol: 0.06, density: 0.8, oct: 12 } }),
  B('disco', '복고 디스코', '레트로·게임', '반짝이는 미러볼', { bpm: 118, prog: C([57, 'min'], [62, 'min'], [55, 'maj'], [60, 'maj']), drums: 'house', bass: 'offbeat', pad: { type: 'sawtooth', cut: 2000, vol: 0.03 }, arp: { type: 'triangle', vol: 0.09, rate: 0.5, oct: 12, pluck: true } }),
  B('xmas', '크리스마스 벨', '계절·이벤트', '따뜻한 겨울', { bpm: 100, prog: C([60, 'maj'], [65, 'maj'], [67, 'dom'], [60, 'maj']), drums: 'half', bass: 'root', pad: { type: 'triangle', cut: 2000, vol: 0.03 }, arp: { type: 'sine', vol: 0.12, rate: 0.5, oct: 24, pluck: true } }),
  B('newyear', '신년 축하', '계절·이벤트', '새 출발의 설렘', { bpm: 126, prog: C([60, 'maj'], [67, 'maj'], [69, 'min'], [65, 'maj']), drums: 'four', bass: 'eighth', pad: { type: 'sawtooth', cut: 2200, vol: 0.04 }, lead: { type: 'square', vol: 0.045, density: 0.7, oct: 12 } }),
  B('party', '생일 파티', '계절·이벤트', '축하 분위기', { bpm: 124, prog: C([65, 'maj'], [70, 'maj'], [72, 'dom'], [65, 'maj']), drums: 'four', bass: 'eighth', pad: { type: 'square', cut: 2500, vol: 0.02 }, lead: { type: 'triangle', vol: 0.1, density: 0.8, oct: 12 } }),
  B('halloween', '할로윈', '계절·이벤트', '으스스한 재미', { bpm: 108, prog: C([57, 'min'], [56, 'dim'], [57, 'min'], [52, 'dom']), drums: 'half', bass: 'walk', pad: { type: 'sawtooth', cut: 800, vol: 0.04 }, lead: { type: 'square', vol: 0.05, density: 0.5, oct: 12 } }),
  B('corporate', '코퍼레이트', '비즈니스', '신뢰감 있는 발표', { bpm: 110, prog: C([60, 'maj'], [67, 'maj'], [57, 'min'], [65, 'maj']), drums: 'half', bass: 'eighth', pad: { type: 'triangle', cut: 2000, vol: 0.04 }, arp: { type: 'sine', vol: 0.1, rate: 0.5, oct: 12, pluck: true } }),
  B('techpres', '테크 프레젠테이션', '비즈니스', '미래지향 IT', { bpm: 118, prog: C([62, 'maj'], [59, 'min'], [64, 'min'], [67, 'maj']), drums: 'four', bass: 'offbeat', pad: { type: 'sawtooth', cut: 1800, vol: 0.03 }, arp: { type: 'triangle', vol: 0.08, rate: 0.25, oct: 12, pluck: true } }),
  B('newsig', '뉴스 시그널', '비즈니스', '또렷하고 긴박', { bpm: 124, prog: C([60, 'maj'], [65, 'maj'], [67, 'sus'], [60, 'maj']), drums: 'march', bass: 'root', pad: { type: 'sawtooth', cut: 2000, vol: 0.035 }, lead: { type: 'square', vol: 0.05, density: 0.55, oct: 12 } }),
];
export const BGM2_CATS = [...new Set(BGM2.map(b => b.cat))];
export const BGM2_BY_ID = Object.fromEntries(BGM2.map(b => [b.id, b]));

// 데이터 기반 작곡기
export function song2(oc, out, id, total) {
  const cfg = BGM2_BY_ID[id].cfg;
  const bpb = cfg.beats || 4, beat = 60 / cfg.bpm, bar = beat * bpb;
  const r = rng(id.length * 131 + id.charCodeAt(0));
  const master = oc.createGain(); master.gain.value = 0.8; master.connect(out);
  const dl = oc.createDelay(1); dl.delayTime.value = beat * 0.75; const fb = oc.createGain(); fb.gain.value = 0.25;
  const wet = oc.createGain(); wet.gain.value = 0.28; dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(master);
  const bus = oc.createGain(); bus.connect(master); bus.connect(dl);
  const bars = Math.ceil(total / bar);
  const sc = [0, 2, 4, 7, 9];
  for (let b = 0; b < bars; b++) {
    const t = b * bar, ch = cfg.prog[b % cfg.prog.length], root = ch[0];
    const last = t + bar > total - bar, v = last ? 0.55 : (b === 0 ? 0.8 : 1);
    if (cfg.pad) pad(oc, bus, ch, t, bar + 0.2, cfg.pad.vol * v, cfg.pad.type, cfg.pad.cut);
    // 드럼
    const D = cfg.drums;
    if (D === 'four') { for (let i = 0; i < bpb; i++) { kick(oc, master, t + i * beat, 0.8 * v); if (i % 2) snare(oc, master, t + i * beat, 0.24 * v); } for (let i = 0; i < bpb * 2; i++) hat(oc, master, t + i * beat / 2, (i % 2 ? 0.07 : 0.11) * v); }
    else if (D === 'half') { kick(oc, master, t, 0.75 * v); kick(oc, master, t + beat * 2.5, 0.5 * v); snare(oc, master, t + beat * 2, 0.22 * v); for (let i = 0; i < bpb; i++) hat(oc, master, t + i * beat, 0.07 * v); }
    else if (D === 'trap') { kick(oc, master, t, 0.9 * v); kick(oc, master, t + beat * 2.75, 0.7 * v); snare(oc, master, t + beat * 2, 0.3 * v); for (let i = 0; i < 16; i++) if (i % 8 !== 7 || r() > 0.4) hat(oc, master, t + i * beat / 4, (i % 4 ? 0.05 : 0.09) * v); }
    else if (D === 'boombap') { kick(oc, master, t, 0.85 * v); kick(oc, master, t + beat * 2.5, 0.6 * v); snare(oc, master, t + beat, 0.3 * v); snare(oc, master, t + beat * 3, 0.3 * v); for (let i = 0; i < 8; i++) hat(oc, master, t + i * beat / 2 + (i % 2 ? beat * 0.06 : 0), 0.06 * v); }
    else if (D === 'house') { for (let i = 0; i < bpb; i++) { kick(oc, master, t + i * beat, 0.8 * v); hat(oc, master, t + i * beat + beat / 2, 0.12 * v); if (i % 2) snare(oc, master, t + i * beat, 0.2 * v); } }
    else if (D === 'dnb') { for (let k = 0; k < 2; k++) { const o2 = k * bar / 2; kick(oc, master, t + o2, 0.8 * v); snare(oc, master, t + o2 + beat * 0.5 * 2 / 2, 0.28 * v); kick(oc, master, t + o2 + beat * 1.25, 0.6 * v); snare(oc, master, t + o2 + beat * 1.5, 0.3 * v); } for (let i = 0; i < 16; i++) hat(oc, master, t + i * bar / 16, 0.05 * v); }
    else if (D === 'waltz') { kick(oc, master, t, 0.7 * v); hat(oc, master, t + beat, 0.1 * v); hat(oc, master, t + beat * 2, 0.1 * v); }
    else if (D === 'march') { for (let i = 0; i < bpb * 2; i++) snare(oc, master, t + i * beat / 2, (i % 2 ? 0.09 : 0.14) * v); kick(oc, master, t, 0.7 * v); kick(oc, master, t + beat * 2, 0.6 * v); }
    else if (D === 'epic') { [0, 1.5, 2, 3].forEach(i => T(oc, master, 90, t + i * beat, 0.35, 'sine', 0.7 * v, 45)); if (b % 2) N(oc, master, t + bar - 0.01, 0.9, 0.1 * v, 'highpass', 5000); }
    // 베이스
    const BS = cfg.bass;
    if (BS === 'root') for (let i = 0; i < bpb; i++) T(oc, master, mtof(root - 24), t + i * beat, beat * 0.9, 'triangle', 0.3 * v);
    else if (BS === 'eighth') for (let i = 0; i < bpb * 2; i++) T(oc, master, mtof(root - 24 + (i % 4 === 3 ? 7 : 0)), t + i * beat / 2, beat * 0.45, 'triangle', 0.26 * v);
    else if (BS === 'offbeat') for (let i = 0; i < bpb; i++) T(oc, master, mtof(root - 24), t + i * beat + beat / 2, beat * 0.4, 'sawtooth', 0.14 * v, undefined, 900);
    else if (BS === 'walk') [0, 4, 7, 5].slice(0, bpb).forEach((o, i) => T(oc, master, mtof(root - 24 + o), t + i * beat, beat * 0.9, 'sine', 0.38 * v));
    else if (BS === 'sub') T(oc, master, mtof(root - 24), t, bar * 0.95, 'sine', 0.4 * v);
    // 아르페지오·멜로디
    if (cfg.arp) { const step = beat * cfg.arp.rate, n = Math.round(bar / step); for (let i = 0; i < n; i++) { const note = ch[i % ch.length] + (cfg.arp.oct || 0); const dur = cfg.arp.pluck ? Math.max(0.2, step * 1.6) : step * 0.8; T(oc, bus, mtof(note), t + i * step, dur, cfg.arp.type, cfg.arp.vol * v, undefined, cfg.arp.lp); } }
    if (cfg.lead) { const steps = bpb * 2; for (let i = 0; i < steps; i++) if (r() < cfg.lead.density) T(oc, bus, mtof(root + (cfg.lead.oct || 12) + sc[Math.floor(r() * 5)]), t + i * beat / 2, beat * (r() > 0.6 ? 0.9 : 0.4), cfg.lead.type, cfg.lead.vol * v, undefined, cfg.lead.lp); }
    if (cfg.riser && b % 4 === 3) N(oc, master, t, bar, 0.2 * v, 'bandpass', 300, 6000, 2);
  }
}

export const makeBgm2 = (b, dur = 30) => renderOffline(dur, (oc, o) => song2(oc, o, b.id, dur));
