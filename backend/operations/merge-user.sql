-- ID を見るのは最初の文だけ。残りは、まとめ済みの利用者に残っている分をまとめた先へ移すので、何度流しても同じ結果になる。
UPDATE users
SET merged_into = '{kept_id}'
WHERE id = '{duplicate_id}'
  AND id <> '{kept_id}'
  AND merged_into IS NULL
  AND EXISTS (SELECT 1 FROM users WHERE id = '{kept_id}' AND merged_into IS NULL)
RETURNING id, merged_into;

-- API は行き先を1段しかたどらない。
UPDATE users
SET merged_into = next.merged_into
FROM users AS next
WHERE next.id = users.merged_into AND next.merged_into IS NOT NULL;

UPDATE identities
SET user_id = u.merged_into
FROM users AS u
WHERE u.id = identities.user_id AND u.merged_into IS NOT NULL;

-- user_id を書き換えるだけでは seq が古いままで、取り込みの目印が先へ進んだ端末に届かない。
INSERT INTO play_records (
  user_id, record_id, game_id, started_at, completed_at,
  payload_version, payload, problem_id,
  client_id, app_revision, away_ms, how_to_play_ms, received_at)
SELECT
  u.merged_into, r.record_id, r.game_id, r.started_at, r.completed_at,
  r.payload_version, r.payload, r.problem_id,
  r.client_id, r.app_revision, r.away_ms, r.how_to_play_ms, r.received_at
FROM users AS u
JOIN play_records AS r ON r.user_id = u.id
WHERE u.merged_into IS NOT NULL
ORDER BY r.seq
ON CONFLICT (user_id, record_id) DO NOTHING;

INSERT OR REPLACE INTO play_attempts (
  user_id, game_id, started_at, difficulty, problem_identity,
  problem_id, abandoned_at, progress, updated_at,
  client_id, app_revision, away_ms, how_to_play_ms, received_at)
SELECT
  u.merged_into, a.game_id, a.started_at, a.difficulty, a.problem_identity,
  a.problem_id, a.abandoned_at, a.progress, a.updated_at,
  a.client_id, a.app_revision, a.away_ms, a.how_to_play_ms, a.received_at
FROM users AS u
JOIN play_attempts AS a ON a.user_id = u.id
WHERE u.merged_into IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM play_attempts AS kept
    WHERE kept.user_id = u.merged_into
      AND kept.game_id = a.game_id
      AND kept.started_at = a.started_at
      AND kept.updated_at >= a.updated_at)
ORDER BY a.updated_at;

INSERT INTO clients (
  user_id, id, first_seen_at, last_seen_at, app_revision,
  os, os_version, browser, browser_version,
  viewport_width, viewport_height, device_pixel_ratio, touch, display_mode)
SELECT
  u.merged_into, c.id, c.first_seen_at, c.last_seen_at, c.app_revision,
  c.os, c.os_version, c.browser, c.browser_version,
  c.viewport_width, c.viewport_height, c.device_pixel_ratio, c.touch, c.display_mode
FROM users AS u
JOIN clients AS c ON c.user_id = u.id
WHERE u.merged_into IS NOT NULL
ON CONFLICT (user_id, id) DO UPDATE SET
  last_seen_at = excluded.last_seen_at,
  app_revision = excluded.app_revision,
  os = excluded.os,
  os_version = excluded.os_version,
  browser = excluded.browser,
  browser_version = excluded.browser_version,
  viewport_width = excluded.viewport_width,
  viewport_height = excluded.viewport_height,
  device_pixel_ratio = excluded.device_pixel_ratio,
  touch = excluded.touch,
  display_mode = excluded.display_mode
WHERE excluded.last_seen_at > clients.last_seen_at;

UPDATE OR IGNORE error_reports
SET user_id = u.merged_into
FROM users AS u
WHERE u.id = error_reports.user_id AND u.merged_into IS NOT NULL;

-- 移した後に届いた分は残し、もう一度流したときに移す。
DELETE FROM play_records
WHERE user_id IN (SELECT id FROM users WHERE merged_into IS NOT NULL)
  AND EXISTS (
    SELECT 1
    FROM users AS u
    JOIN play_records AS kept ON kept.user_id = u.merged_into
    WHERE u.id = play_records.user_id
      AND kept.record_id = play_records.record_id);

DELETE FROM play_attempts
WHERE user_id IN (SELECT id FROM users WHERE merged_into IS NOT NULL)
  AND EXISTS (
    SELECT 1
    FROM users AS u
    JOIN play_attempts AS kept ON kept.user_id = u.merged_into
    WHERE u.id = play_attempts.user_id
      AND kept.game_id = play_attempts.game_id
      AND kept.started_at = play_attempts.started_at
      AND kept.updated_at >= play_attempts.updated_at);

DELETE FROM clients
WHERE user_id IN (SELECT id FROM users WHERE merged_into IS NOT NULL);

DELETE FROM error_reports
WHERE user_id IN (SELECT id FROM users WHERE merged_into IS NOT NULL);
