-- 端末（ブラウザ）ごとに1行。最後に開いたときの種類を持つ。
CREATE TABLE clients (
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  -- 記録と試行の client_id と同じ、端末で作る乱数。
  id TEXT NOT NULL,
  first_seen_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL,
  app_revision TEXT,
  os TEXT,
  os_version TEXT,
  browser TEXT,
  browser_version TEXT,
  viewport_width INTEGER,
  viewport_height INTEGER,
  device_pixel_ratio REAL,
  touch INTEGER,
  display_mode TEXT,
  PRIMARY KEY (user_id, id)
) STRICT;

-- 画面で起きた不具合。古くなった行は、次に報告か端末の種類が届いたときに消す。
CREATE TABLE error_reports (
  -- 端末で作る乱数。同じ報告が2度届いても1行のままにする。
  id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  client_id TEXT,
  app_revision TEXT,
  occurred_at INTEGER NOT NULL,
  received_at INTEGER NOT NULL,
  kind TEXT NOT NULL,
  name TEXT,
  message TEXT,
  -- 配信したスクリプトの中の位置を、投げた場所から1行に1つずつ。
  stack TEXT,
  screen TEXT,
  game_id TEXT,
  problem_id TEXT,
  -- clients は最後に開いたときの種類で上書きされるので、起きたときの種類を持つ。
  os TEXT,
  os_version TEXT,
  browser TEXT,
  browser_version TEXT,
  viewport_width INTEGER,
  viewport_height INTEGER,
  device_pixel_ratio REAL,
  touch INTEGER,
  display_mode TEXT,
  -- 利用者を含めないと、他人の報告の id を先に送って保存を妨げられる。
  PRIMARY KEY (user_id, id)
) STRICT;
CREATE INDEX error_reports_received ON error_reports (received_at);
CREATE INDEX error_reports_user ON error_reports (user_id, received_at);
