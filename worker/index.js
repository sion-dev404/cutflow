// 컷플로우 서버: 회원가입·로그인·프로젝트 클라우드 저장 (Cloudflare Workers + D1)
const CONSENT_VER = '2026-11-28';
const SESSION_DAYS = 30;
const PBKDF2_ITER = 100000;
const MAX_PROJECT = 1_500_000;      // 프로젝트 JSON 최대 크기(바이트)
const MAX_PROJECTS = 200;           // 계정당 프로젝트 수
const ALLOWED_ORIGINS = ['https://sion-dev404.github.io', 'http://localhost:5310', 'http://127.0.0.1:5310'];

const enc = new TextEncoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const rand = n => crypto.getRandomValues(new Uint8Array(n));
const sha256 = async s => b64u(await crypto.subtle.digest('SHA-256', enc.encode(s)));

async function hashPw(pw, salt) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITER }, key, 256);
  return b64u(bits);
}
function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }

function cors(req) {
  const o = req.headers.get('Origin');
  if (!o || !ALLOWED_ORIGINS.includes(o)) return {};
  return { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
}
const json = (req, data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...cors(req) },
});

async function body(req, max = 20000) {
  const len = +req.headers.get('Content-Length') || 0;
  if (len > max) throw new HttpError(413, '보내는 데이터가 너무 커요.');
  const t = await req.text();
  if (t.length > max) throw new HttpError(413, '보내는 데이터가 너무 커요.');
  try { return JSON.parse(t || '{}'); } catch { throw new HttpError(400, '잘못된 요청이에요.'); }
}

const normEmail = e => String(e || '').trim().toLowerCase();
const validEmail = e => e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

async function newSession(env, userId) {
  const token = b64u(rand(32));
  const now = Date.now();
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, created, expires) VALUES (?, ?, ?, ?)')
    .bind(await sha256(token), userId, now, now + SESSION_DAYS * 864e5).run();
  return token;
}

async function auth(req, env) {
  const h = req.headers.get('Authorization') || '';
  const m = h.match(/^Bearer ([A-Za-z0-9_-]{20,100})$/);
  if (!m) throw new HttpError(401, '로그인이 필요해요.');
  const th = await sha256(m[1]);
  const row = await env.DB.prepare('SELECT s.user_id, s.expires, u.email, u.created FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?').bind(th).first();
  if (!row || row.expires < Date.now()) {
    if (row) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(th).run();
    throw new HttpError(401, '로그인이 만료됐어요. 다시 로그인해 주세요.');
  }
  // 오래 쓰면 기간 연장
  if (row.expires - Date.now() < (SESSION_DAYS - 1) * 864e5)
    await env.DB.prepare('UPDATE sessions SET expires = ? WHERE token_hash = ?').bind(Date.now() + SESSION_DAYS * 864e5, th).run();
  return { id: row.user_id, email: row.email, created: row.created, tokenHash: th };
}

async function signup(req, env) {
  const b = await body(req);
  const email = normEmail(b.email), pw = String(b.password || '');
  if (!validEmail(email)) throw new HttpError(400, '이메일 주소를 확인해 주세요.');
  if (pw.length < 8 || pw.length > 200) throw new HttpError(400, '비밀번호는 8자 이상으로 정해 주세요.');
  if (b.consent !== true) throw new HttpError(400, '개인정보 수집·이용에 동의해야 가입할 수 있어요.');
  const exists = await env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(email).first();
  if (exists) throw new HttpError(409, '이미 가입된 이메일이에요. 로그인해 주세요.');
  const salt = rand(16), id = b64u(rand(12)), now = Date.now();
  await env.DB.prepare('INSERT INTO users (id, email, pw_hash, pw_salt, created, consent_at, consent_ver) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(id, email, await hashPw(pw, salt), b64u(salt), now, now, CONSENT_VER).run();
  return json(req, { token: await newSession(env, id), user: { email, created: now } }, 201);
}

async function login(req, env) {
  const b = await body(req);
  const email = normEmail(b.email), pw = String(b.password || '');
  const since = Date.now() - 15 * 60e3;
  await env.DB.prepare('DELETE FROM login_fails WHERE ts < ?').bind(since).run();
  const fails = await env.DB.prepare('SELECT COUNT(*) AS n FROM login_fails WHERE email = ? AND ts >= ?').bind(email, since).first('n');
  if (fails >= 5) throw new HttpError(429, '로그인을 여러 번 실패했어요. 15분 뒤에 다시 시도해 주세요.');
  const u = await env.DB.prepare('SELECT id, email, pw_hash, pw_salt, created FROM users WHERE email = ?').bind(email).first();
  const ok = u && safeEqual(await hashPw(pw, fromB64u(u.pw_salt)), u.pw_hash);
  if (!ok) {
    if (!u) await hashPw(pw, rand(16)); // 가입 여부가 응답 시간으로 드러나지 않게
    await env.DB.prepare('INSERT INTO login_fails (email, ts) VALUES (?, ?)').bind(email, Date.now()).run();
    throw new HttpError(401, '이메일 또는 비밀번호가 맞지 않아요.');
  }
  await env.DB.prepare('DELETE FROM login_fails WHERE email = ?').bind(email).run();
  await env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND expires < ?').bind(u.id, Date.now()).run();
  return json(req, { token: await newSession(env, u.id), user: { email: u.email, created: u.created } });
}

async function changePw(req, env, me) {
  const b = await body(req);
  const u = await env.DB.prepare('SELECT pw_hash, pw_salt FROM users WHERE id = ?').bind(me.id).first();
  if (!safeEqual(await hashPw(String(b.current || ''), fromB64u(u.pw_salt)), u.pw_hash)) throw new HttpError(403, '지금 비밀번호가 맞지 않아요.');
  const pw = String(b.password || '');
  if (pw.length < 8 || pw.length > 200) throw new HttpError(400, '새 비밀번호는 8자 이상으로 정해 주세요.');
  const salt = rand(16);
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET pw_hash = ?, pw_salt = ? WHERE id = ?').bind(await hashPw(pw, salt), b64u(salt), me.id),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').bind(me.id, me.tokenHash),
  ]);
  return json(req, { ok: true });
}

async function deleteMe(req, env, me) {
  const b = await body(req);
  const u = await env.DB.prepare('SELECT pw_hash, pw_salt FROM users WHERE id = ?').bind(me.id).first();
  if (!safeEqual(await hashPw(String(b.password || ''), fromB64u(u.pw_salt)), u.pw_hash)) throw new HttpError(403, '비밀번호가 맞지 않아요.');
  await env.DB.batch([
    env.DB.prepare('DELETE FROM projects WHERE user_id = ?').bind(me.id),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(me.id),
    env.DB.prepare('DELETE FROM login_fails WHERE email = ?').bind(me.email),
    env.DB.prepare('DELETE FROM users WHERE id = ?').bind(me.id),
  ]);
  return json(req, { ok: true });
}

async function exportMe(req, env, me) {
  const u = await env.DB.prepare('SELECT email, created, consent_at, consent_ver FROM users WHERE id = ?').bind(me.id).first();
  const { results } = await env.DB.prepare('SELECT id, name, ratio, updated, data FROM projects WHERE user_id = ?').bind(me.id).all();
  return json(req, { exportedAt: new Date().toISOString(), account: u, projects: results.map(p => ({ ...p, data: JSON.parse(p.data) })) });
}

// 자동 자막: 브라우저가 16kHz 모노 WAV 조각(base64)을 보내면 Whisper large-v3-turbo로 인식
const DAILY_AI_SECONDS = 3600;   // 계정당 하루 60분
async function transcribe(req, env, me) {
  if (!env.AI) throw new HttpError(503, '자동 자막 기능이 아직 연결되지 않았어요.');
  const b = await body(req, 14_000_000);
  const audio = String(b.audio || '');
  if (audio.length < 1000) throw new HttpError(400, '음성이 너무 짧아요.');
  // 길이 = (base64 → 바이트 − WAV 머리 44) ÷ (16000Hz × 2바이트)
  const seconds = Math.max(1, ((audio.length * 3) / 4 - 44) / 32000);
  if (seconds > 400) throw new HttpError(413, '한 번에 보낼 수 있는 음성은 약 6분까지예요.');
  const day = new Date().toISOString().slice(0, 10);
  let used = 0, quotaOk = true;
  try {
    used = (await env.DB.prepare('SELECT seconds FROM ai_usage WHERE user_id = ? AND day = ?').bind(me.id, day).first('seconds')) || 0;
  } catch { quotaOk = false; }  // 사용량 표가 아직 없으면 제한 없이 진행
  if (quotaOk && used + seconds > DAILY_AI_SECONDS) throw new HttpError(429, '오늘 쓸 수 있는 자동 자막 시간(60분)을 모두 썼어요. 내일 다시 해 주세요.');
  const input = { audio, task: 'transcribe', vad_filter: true, condition_on_previous_text: false };
  const lang = String(b.language || '').toLowerCase();
  if (/^[a-z]{2,3}$/.test(lang)) input.language = lang;
  let r;
  try { r = await env.AI.run('@cf/openai/whisper-large-v3-turbo', input); }
  catch (e) { console.error('whisper', e && e.message); throw new HttpError(502, '음성 인식 서버가 잠시 응답하지 않아요. 잠시 뒤 다시 해 주세요.'); }
  if (quotaOk) {
    try {
      await env.DB.prepare('INSERT INTO ai_usage (user_id, day, seconds) VALUES (?, ?, ?) ON CONFLICT(user_id, day) DO UPDATE SET seconds = seconds + excluded.seconds').bind(me.id, day, Math.round(seconds)).run();
    } catch {}
  }
  const segments = (r.segments || []).map(x => ({
    start: +x.start || 0, end: +x.end || 0, text: String(x.text || '').trim(),
    words: (x.words || []).map(w => ({ word: w.word, start: +w.start || 0, end: +w.end || 0 })),
  })).filter(x => x.text);
  return json(req, { language: r.transcription_info && r.transcription_info.language || lang || '', text: r.text || '', segments });
}

// AI 문구: 졸업 영상에 들어갈 글(제목·편지·한마디·사진 설명)을 한국어로 써 줌. 학생 이름은 받지도 보내지도 않음.
const DAILY_AI_TEXT = 30;
const TEXT_MODELS = ['@cf/google/gemma-4-26b-a4b-it', '@cf/zai-org/glm-4.7-flash'];
async function aiGraduation(req, env, me) {
  if (!env.AI) throw new HttpError(503, 'AI 기능이 아직 연결되지 않았어요.');
  const b = await body(req, 4000);
  const clean = (v, n) => String(v || '').replace(/[\r\n<>{}\`]/g, ' ').trim().slice(0, n);
  const school = clean(b.school, 40) || '우리 학교', grade = clean(b.grade, 30);
  const tone = ['따뜻하게', '웃기게', '감동적으로', '깔끔하게'].includes(b.tone) ? b.tone : '따뜻하게';
  const count = Math.max(0, Math.min(60, Math.floor(+b.count || 0)));
  const day = 't:' + new Date().toISOString().slice(0, 10);
  let used = 0, quotaOk = true;
  try { used = (await env.DB.prepare('SELECT seconds FROM ai_usage WHERE user_id = ? AND day = ?').bind(me.id, day).first('seconds')) || 0; } catch { quotaOk = false; }
  if (quotaOk && used >= DAILY_AI_TEXT) throw new HttpError(429, '오늘 AI 문구를 쓸 수 있는 횟수(30번)를 모두 썼어요. 내일 다시 해 주세요.');
  const sys = '너는 한국의 학교 졸업 축하 영상에 들어갈 문구를 쓰는 작가야. 유치원, 초등학교, 중학교, 고등학교, 대학교 어디든 될 수 있으니 학교 이름과 학년에서 학교급을 짐작해서 그 나이에 맞는 말투로 써. 유치원·초등학생은 쉽고 귀여운 말, 중·고등학생은 담백하고 진솔하게, 대학생과 성인은 차분하고 품위 있게. 어느 경우든 따뜻하고 예의 바르게 써. 학교급을 알 수 없으면 특정 학교급이나 "6년" 같은 기간을 단정하지 마. 반드시 JSON 객체 하나만 출력하고 다른 글은 쓰지 마.';
  const user = '학교: ' + school + '\n학년·반: ' + (grade || '(적지 않음)') + '\n분위기: ' + tone + '\n사진 수: ' + count + '\n\n다음 키를 가진 JSON만 출력해.\n'
    + '{"title": "영상 제목, 14자 이내", "subtitle": "부제목, 28자 이내", "teacher": "선생님께 드리는 글 2~3문장, 120자 이내", "friends": "친구들에게 건네는 말 2문장, 100자 이내", "ending": "마지막 한 줄, 22자 이내", "captions": [사진마다 어울리는 짧은 한 줄 ' + count + '개, 각 14자 이내, 서로 다르게]}\n'
    + '실제 사람 이름은 쓰지 말고 우리, 친구들, 선생님처럼 표현해. 따옴표 안에 줄바꿈을 넣지 마.';
  let text = '', lastErr = null;
  for (const model of TEXT_MODELS) {
    try {
      const r = await env.AI.run(model, { messages: [{ role: 'system', content: sys }, { role: 'user', content: user }], max_tokens: 1800, temperature: 0.8 });
      text = (r && (r.response || (r.choices && r.choices[0] && r.choices[0].message && r.choices[0].message.content))) || '';
      if (typeof text !== 'string') text = JSON.stringify(text);
      if (text.includes('{')) break;
    } catch (e) { lastErr = e; console.error('ai text', model, e && e.message); }
  }
  const m = text.match(/\{[\s\S]*\}/);
  let j = null;
  try { j = m ? JSON.parse(m[0]) : null; } catch { j = null; }
  if (!j) { console.error('ai parse fail', lastErr && lastErr.message, text.slice(0, 200)); throw new HttpError(502, 'AI가 문구를 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.'); }
  const str = (v, n, d) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : d);
  let caps = Array.isArray(j.captions) ? j.captions.map(x => str(x, 24, '')).filter(Boolean) : [];
  const fallback = ['함께한 소중한 순간', '웃음이 가득했던 날', '우리가 함께한 시간', '잊지 못할 추억', '모두 힘내자!', '고마워, 친구들'];
  while (caps.length < count) caps.push(fallback[caps.length % fallback.length]);
  if (quotaOk) { try { await env.DB.prepare('INSERT INTO ai_usage (user_id, day, seconds) VALUES (?, ?, 1) ON CONFLICT(user_id, day) DO UPDATE SET seconds = seconds + 1').bind(me.id, day).run(); } catch {} }
  return json(req, {
    title: str(j.title, 24, '졸업을 축하합니다'), subtitle: str(j.subtitle, 40, (school + ' ' + grade).trim()),
    teacher: str(j.teacher, 220, '선생님, 그동안 가르쳐 주셔서 감사합니다.'), friends: str(j.friends, 180, '친구들아, 함께해서 행복했어. 앞으로도 서로 응원하자!'),
    ending: str(j.ending, 32, '졸업을 진심으로 축하합니다'), captions: caps.slice(0, count),
  });
}

const validId = id => /^[A-Za-z0-9_-]{4,40}$/.test(id);

async function route(req, env) {
  const url = new URL(req.url);
  const p = url.pathname, m = req.method;
  if (m === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
  // 다른 사이트에서 보낸 요청은 거절 (허용한 주소만)
  const origin = req.headers.get('Origin');
  if (origin && origin !== url.origin && !ALLOWED_ORIGINS.includes(origin)) throw new HttpError(403, '허용되지 않은 주소에서 온 요청이에요.');

  if (p === '/api/health') return json(req, { ok: true });
  if (p === '/api/auth/signup' && m === 'POST') return signup(req, env);
  if (p === '/api/auth/login' && m === 'POST') return login(req, env);

  const me = await auth(req, env);
  if (p === '/api/transcribe' && m === 'POST') return transcribe(req, env, me);
  if (p === '/api/ai/graduation' && m === 'POST') return aiGraduation(req, env, me);
  if (p === '/api/auth/logout' && m === 'POST') {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(me.tokenHash).run();
    return json(req, { ok: true });
  }
  if (p === '/api/me' && m === 'GET') return json(req, { email: me.email, created: me.created });
  if (p === '/api/me' && m === 'DELETE') return deleteMe(req, env, me);
  if (p === '/api/me/password' && m === 'POST') return changePw(req, env, me);
  if (p === '/api/me/export' && m === 'GET') return exportMe(req, env, me);

  if (p === '/api/projects' && m === 'GET') {
    const { results } = await env.DB.prepare('SELECT id, name, ratio, updated, thumb FROM projects WHERE user_id = ? ORDER BY updated DESC').bind(me.id).all();
    return json(req, results);
  }
  const pm = p.match(/^\/api\/projects\/([^/]+)$/);
  if (pm) {
    const id = pm[1];
    if (!validId(id)) throw new HttpError(400, '잘못된 프로젝트예요.');
    if (m === 'GET') {
      const r = await env.DB.prepare('SELECT data FROM projects WHERE user_id = ? AND id = ?').bind(me.id, id).first();
      if (!r) throw new HttpError(404, '프로젝트가 없어요.');
      return new Response(r.data, { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors(req) } });
    }
    if (m === 'PUT') {
      const proj = await body(req, MAX_PROJECT);
      if (proj.id !== id || !Array.isArray(proj.clips) || !Array.isArray(proj.tracks)) throw new HttpError(400, '프로젝트 형식이 맞지 않아요.');
      const prev = await env.DB.prepare('SELECT updated FROM projects WHERE user_id = ? AND id = ?').bind(me.id, id).first();
      if (!prev) {
        const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM projects WHERE user_id = ?').bind(me.id).first('n');
        if (n >= MAX_PROJECTS) throw new HttpError(403, `클라우드에는 프로젝트를 ${MAX_PROJECTS}개까지 저장할 수 있어요.`);
      } else if (url.searchParams.get('force') !== '1' && prev.updated > (+proj.updated || 0)) {
        return json(req, { ok: false, stale: true, updated: prev.updated }, 409);
      }
      const thumb = typeof proj.thumb === 'string' && proj.thumb.length < 120000 && proj.thumb.startsWith('data:image/') ? proj.thumb : null;
      const name = String(proj.name || '제목 없는 동영상').slice(0, 120), ratio = String(proj.ratio || '16:9').slice(0, 10);
      await env.DB.prepare(`INSERT INTO projects (id, user_id, name, ratio, updated, thumb, data) VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id, id) DO UPDATE SET name = excluded.name, ratio = excluded.ratio, updated = excluded.updated, thumb = excluded.thumb, data = excluded.data`)
        .bind(id, me.id, name, ratio, +proj.updated || Date.now(), thumb, JSON.stringify(proj)).run();
      return json(req, { ok: true });
    }
    if (m === 'DELETE') {
      await env.DB.prepare('DELETE FROM projects WHERE user_id = ? AND id = ?').bind(me.id, id).run();
      return json(req, { ok: true });
    }
  }
  throw new HttpError(404, '없는 주소예요.');
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try { return await route(req, env); }
    catch (e) {
      if (e instanceof HttpError) return json(req, { error: e.message }, e.status);
      console.error(e);
      return json(req, { error: '서버에서 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.' }, 500);
    }
  },
};
