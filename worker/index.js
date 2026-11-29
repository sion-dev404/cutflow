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
