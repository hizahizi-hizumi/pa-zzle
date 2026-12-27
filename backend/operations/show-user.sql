WITH kept AS (
  SELECT COALESCE(merged_into, id) AS id
  FROM users
  WHERE id = '{id}'
    OR id IN (SELECT user_id FROM identities WHERE subject = '{id}')
)
SELECT
  u.id,
  u.merged_into,
  datetime(u.created_at / 1000, 'unixepoch', '+9 hours') AS created,
  datetime(u.last_seen_at / 1000, 'unixepoch', '+9 hours') AS last_seen,
  (SELECT group_concat(subject, ', ') FROM identities WHERE user_id = u.id) AS access_ids,
  (SELECT COUNT(*) FROM play_records WHERE user_id = u.id) AS records,
  (SELECT COUNT(*) FROM play_attempts WHERE user_id = u.id) AS attempts,
  (SELECT COUNT(*) FROM clients WHERE user_id = u.id) AS devices,
  (SELECT COUNT(*) FROM error_reports WHERE user_id = u.id) AS errors,
  (
    SELECT game_id || ' ' || datetime(MAX(completed_at) / 1000, 'unixepoch', '+9 hours')
    FROM play_records
    WHERE user_id = u.id
  ) AS last_cleared
FROM users u
WHERE u.id IN (SELECT id FROM kept) OR u.merged_into IN (SELECT id FROM kept)
ORDER BY u.merged_into IS NOT NULL, u.created_at;
