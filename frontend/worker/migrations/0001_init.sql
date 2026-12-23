-- 時刻はすべてミリ秒の UNIX 時刻。

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  -- 書き込みを抑えるため、1日に1回だけ更新する。
  last_seen_at INTEGER NOT NULL,
  -- ほかの利用者へまとめた後の行き先。
  merged_into TEXT REFERENCES users (id) ON DELETE CASCADE
) STRICT;

-- ログイン手段。1人が複数持てる。メールアドレスは入れない。
CREATE TABLE identities (
  kind TEXT NOT NULL,
  subject TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (kind, subject)
) STRICT;
CREATE INDEX identities_user ON identities (user_id);

-- 完了したプレイ。足すだけで、書き換えない。
CREATE TABLE play_records (
  -- 端末が、どこまで取り込んだかの目印にする。
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  record_id TEXT NOT NULL,
  game_id TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  completed_at INTEGER NOT NULL,
  payload_version INTEGER NOT NULL,
  payload TEXT NOT NULL CHECK (json_valid(payload)),
  problem_id TEXT NOT NULL,
  difficulty TEXT GENERATED ALWAYS AS (json_extract(payload, '$.difficulty')) VIRTUAL,
  client_id TEXT,
  app_revision TEXT,
  away_ms INTEGER,
  how_to_play_ms INTEGER,
  received_at INTEGER NOT NULL,
  -- 利用者を含めないと、他人の記録の id を先に送って保存を妨げられる。
  UNIQUE (user_id, record_id)
) STRICT;
CREATE INDEX play_records_user ON play_records (user_id);

-- 始めたプレイと離脱。
CREATE TABLE play_attempts (
  -- 置き換えると新しい番号になり、取り込み済みの端末にも伝わる。
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  game_id TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  difficulty TEXT NOT NULL,
  problem_identity TEXT NOT NULL CHECK (json_valid(problem_identity)),
  problem_id TEXT NOT NULL,
  abandoned_at INTEGER,
  progress TEXT CHECK (json_valid(progress)),
  updated_at INTEGER NOT NULL,
  client_id TEXT,
  app_revision TEXT,
  away_ms INTEGER,
  how_to_play_ms INTEGER,
  received_at INTEGER NOT NULL,
  UNIQUE (user_id, game_id, started_at),
  CHECK ((abandoned_at IS NULL) = (progress IS NULL))
) STRICT;
CREATE INDEX play_attempts_user ON play_attempts (user_id);
