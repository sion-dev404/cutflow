// 계정·클라우드 저장
import { S, db, emit, on } from './store.js';
import { h, modal, toast, confirmBox, download } from './ui.js';

// GitHub Pages에서 열었을 때는 Cloudflare 서버 주소로 요청
export const WORKER_URL = 'https://cutflow.hangul-editor-cloud.workers.dev';
const API = location.hostname.endsWith('github.io') ? WORKER_URL : '';
const TK = 'cutflow_token', UK = 'cutflow_user';

export const auth = {
  get token() { return localStorage.getItem(TK); },
  get user() { try { return JSON.parse(localStorage.getItem(UK)); } catch { return null; } },
  set(token, user) { localStorage.setItem(TK, token); localStorage.setItem(UK, JSON.stringify(user)); emit('auth'); },
  clear() { localStorage.removeItem(TK); localStorage.removeItem(UK); emit('auth'); },
};
export const loggedIn = () => !!auth.token;

export async function api(path, { method = 'GET', body, raw } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth.token) headers.Authorization = 'Bearer ' + auth.token;
  let res;
  try { res = await fetch(API + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined }); }
  catch { throw Object.assign(new Error('서버에 연결할 수 없어요. 인터넷 연결을 확인해 주세요.'), { offline: true }); }
  if (res.status === 401 && auth.token && !path.startsWith('/api/auth/')) { auth.clear(); }
  const data = raw ? await res.text() : await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data?.error || '요청을 처리하지 못했어요.'), { status: res.status, data });
  return data;
}

// ---------- 로그인 / 가입 창 ----------
export function openAuth(mode = 'login') {
  const email = h('input', { class: 'inp', type: 'email', autocomplete: 'email', placeholder: '이메일' });
  const pw = h('input', { class: 'inp', type: 'password', autocomplete: mode === 'login' ? 'current-password' : 'new-password', placeholder: '비밀번호 (8자 이상)' });
  const pw2 = h('input', { class: 'inp', type: 'password', autocomplete: 'new-password', placeholder: '비밀번호 확인' });
  const agree = h('input', { type: 'checkbox' });
  const age = h('input', { type: 'checkbox' });
  const err = h('p', { class: 'form-err' });
  const isSign = mode === 'signup';
  const submit = async () => {
    err.textContent = '';
    if (isSign) {
      if (pw.value !== pw2.value) { err.textContent = '비밀번호 확인이 일치하지 않아요.'; return false; }
      if (!age.checked) { err.textContent = '만 14세 이상만 가입할 수 있어요.'; return false; }
      if (!agree.checked) { err.textContent = '개인정보 수집·이용에 동의해 주세요.'; return false; }
    }
    btn.disabled = true;
    try {
      const r = await api(isSign ? '/api/auth/signup' : '/api/auth/login', { method: 'POST', body: { email: email.value, password: pw.value, consent: isSign ? agree.checked : undefined } });
      auth.set(r.token, r.user);
      close();
      toast(isSign ? '가입을 환영해요! 이제 프로젝트가 클라우드에도 저장돼요.' : '로그인했어요');
      syncAll();
    } catch (e) { err.textContent = e.message; btn.disabled = false; }
    return false;
  };
  const btn = h('button', { class: 'btn primary big', onclick: submit }, isSign ? '가입하기' : '로그인');
  const body = h('form', { class: 'auth-form', onsubmit: e => { e.preventDefault(); submit(); } },
    email, pw, isSign ? pw2 : null,
    isSign ? h('div', { class: 'consent' },
      h('label', { class: 'row chk' }, age, h('span', {}, h('b', {}, '[필수] '), '만 14세 이상입니다')),
      h('label', { class: 'row chk' }, agree, h('span', {}, h('b', {}, '[필수] '), '개인정보 수집·이용에 동의합니다')),
      h('div', { class: 'consent-box' },
        h('p', {}, '• 수집 항목: 이메일, 비밀번호(암호화하여 저장), 클라우드에 저장한 프로젝트 편집 정보'),
        h('p', {}, '• 목적: 회원 식별·로그인, 프로젝트를 여러 기기에서 이어서 편집'),
        h('p', {}, '• 보관 기간: 회원 탈퇴 시 즉시 삭제'),
        h('p', {}, '• 동의하지 않을 수 있으며, 이 경우 로그인 없이 기기 저장만 이용할 수 있어요.'),
        h('a', { href: '#/privacy', target: '_blank' }, '개인정보처리방침 전문 보기'), ' · ', h('a', { href: '#/terms', target: '_blank' }, '이용약관'),
        h('p', {}, '• 서버는 Cloudflare(미국 등)에서 운영되어 위 정보가 국외에 저장돼요.'))) : null,
    err, btn,
    h('p', { class: 'muted small t-center' }, isSign ? '이미 계정이 있나요? ' : '처음이신가요? ',
      h('a', { href: '#', onclick: e => { e.preventDefault(); close(); openAuth(isSign ? 'login' : 'signup'); } }, isSign ? '로그인' : '회원가입')),
    h('p', { class: 'muted small t-center' }, '로그인 없이도 모든 편집 기능을 쓸 수 있어요. 로그인하면 다른 기기에서도 이어서 편집할 수 있어요.'),
  );
  const close = modal({ title: isSign ? '회원가입' : '로그인', body });
  setTimeout(() => email.focus(), 50);
}

export function openAccount() {
  const u = auth.user; if (!u) return openAuth();
  const cur = h('input', { class: 'inp', type: 'password', placeholder: '지금 비밀번호', autocomplete: 'current-password' });
  const npw = h('input', { class: 'inp', type: 'password', placeholder: '새 비밀번호 (8자 이상)', autocomplete: 'new-password' });
  const delPw = h('input', { class: 'inp', type: 'password', placeholder: '탈퇴하려면 비밀번호 입력', autocomplete: 'current-password' });
  const close = modal({
    title: '내 계정', body: h('div', { class: 'account' },
      h('p', {}, h('b', {}, u.email), h('br'), h('span', { class: 'muted small' }, '가입일 ' + new Date(u.created).toLocaleDateString('ko-KR'))),
      h('details', { class: 'isec' }, h('summary', {}, '비밀번호 바꾸기'), h('div', { class: 'isec-body' }, cur, npw,
        h('button', { class: 'btn sm', onclick: async () => {
          try { await api('/api/me/password', { method: 'POST', body: { current: cur.value, password: npw.value } }); toast('비밀번호를 바꿨어요. 다른 기기는 로그아웃돼요.'); cur.value = npw.value = ''; }
          catch (e) { toast(e.message); }
        } }, '바꾸기'))),
      h('details', { class: 'isec' }, h('summary', {}, '내 데이터 내려받기'), h('div', { class: 'isec-body' },
        h('p', { class: 'muted small' }, '서버에 저장된 계정 정보와 프로젝트를 JSON 파일로 받아요.'),
        h('button', { class: 'btn sm', onclick: async () => {
          try { const t = await api('/api/me/export', { raw: true }); download(new Blob([t], { type: 'application/json' }), 'cutflow-내-데이터.json'); }
          catch (e) { toast(e.message); }
        } }, 'JSON 내려받기'))),
      h('details', { class: 'isec' }, h('summary', {}, '회원 탈퇴'), h('div', { class: 'isec-body' },
        h('p', { class: 'muted small' }, '계정과 클라우드에 저장된 모든 프로젝트가 즉시 영구 삭제돼요. 이 기기에 저장된 프로젝트와 영상 파일은 그대로 남아요.'),
        delPw,
        h('button', { class: 'btn sm danger', onclick: async () => {
          if (!(await confirmBox('회원 탈퇴', '정말 탈퇴할까요? 서버의 데이터는 되돌릴 수 없어요.', '탈퇴'))) return;
          try { await api('/api/me', { method: 'DELETE', body: { password: delPw.value } }); auth.clear(); close(); toast('탈퇴했어요. 그동안 이용해 주셔서 감사해요.'); emit('cloudlist'); }
          catch (e) { toast(e.message); }
        } }, '탈퇴하기'))),
      h('p', { class: 'small' }, h('a', { href: '#/privacy' , onclick: () => close() }, '개인정보처리방침')),
    ),
    actions: [{ label: '로그아웃', onClick: async () => { try { await api('/api/auth/logout', { method: 'POST' }); } catch {} auth.clear(); toast('로그아웃했어요'); emit('cloudlist'); } }, { label: '닫기', primary: true }],
  });
}

// ---------- 동기화 ----------
const pending = new Map();
let timer = null;
export function queuePush(p) {
  if (!loggedIn()) return;
  pending.set(p.id, p);
  clearTimeout(timer);
  timer = setTimeout(flush, 2500);
  emit('sync', 'wait');
}
export async function flush(force = false) {
  clearTimeout(timer);
  if (!loggedIn() || !pending.size) return;
  const items = [...pending.values()]; pending.clear();
  emit('sync', 'busy');
  try {
    for (const p of items) {
      try { await api(`/api/projects/${p.id}${force ? '?force=1' : ''}`, { method: 'PUT', body: p }); }
      catch (e) {
        if (e.status === 409) {
          const ok = await confirmBox('다른 기기에서 바뀌었어요', `"${p.name}"이(가) 다른 기기에서 더 최근에 저장됐어요. 이 기기의 내용으로 덮어쓸까요?`, '덮어쓰기');
          if (ok) await api(`/api/projects/${p.id}?force=1`, { method: 'PUT', body: p });
        } else throw e;
      }
    }
    emit('sync', 'ok');
  } catch (e) {
    for (const p of items) if (!pending.has(p.id)) pending.set(p.id, p);
    emit('sync', e.offline ? 'offline' : 'error');
    if (!e.offline && e.status !== 401) toast('클라우드 저장 실패: ' + e.message);
    clearTimeout(timer); timer = setTimeout(flush, 15000);
  }
}
addEventListener('online', () => flush());

export async function cloudList() {
  if (!loggedIn()) return [];
  try { return await api('/api/projects'); } catch (e) { if (!e.offline) console.warn(e); return null; }
}
export async function pullProject(id) {
  const p = await api('/api/projects/' + id);
  await db.put('projects', p);
  return p;
}
export async function deleteCloud(id) {
  if (!loggedIn()) return;
  try { await api('/api/projects/' + id, { method: 'DELETE' }); } catch (e) { toast('클라우드에서 지우지 못했어요: ' + e.message); }
}

// 로그인 직후: 이 기기에만 있는 프로젝트를 올림
export async function syncAll() {
  const remote = await cloudList();
  if (!remote) return;
  const rmap = new Map(remote.map(r => [r.id, r]));
  const local = await db.all('projects');
  for (const p of local) { const r = rmap.get(p.id); if (!r || r.updated < p.updated) pending.set(p.id, p); }
  await flush();
  emit('cloudlist');
}

