-- 회원
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  pw_hash TEXT NOT NULL,
  pw_salt TEXT NOT NULL,
  created INTEGER NOT NULL,
  consent_at INTEGER NOT NULL,
  consent_ver TEXT NOT NULL
);

-- 로그인 세션 (토큰 원문은 저장하지 않고 SHA-256 해시만 저장)
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);

-- 프로젝트 (편집 내용 JSON)
CREATE TABLE projects (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  ratio TEXT NOT NULL,
  updated INTEGER NOT NULL,
  thumb TEXT,
  data TEXT NOT NULL,
  PRIMARY KEY (user_id, id)
);

-- 로그인 실패 기록 (무차별 대입 방지, 15분 뒤 자동 정리)
CREATE TABLE login_fails (
  email TEXT NOT NULL,
  ts INTEGER NOT NULL
);
CREATE INDEX login_fails_email ON login_fails(email, ts);
