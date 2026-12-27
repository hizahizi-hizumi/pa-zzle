WITH plays AS (
  -- MAX が1つだけの集計では、ほかの列も MAX の値を持つ行から取られるので、クリアした記録があればそれが残る。
  SELECT user_id, game_id, started_at, think_ms, MAX(is_cleared) AS is_cleared
  FROM (
    -- 端末はクリアした試行を送らないことがあるので、記録も始めた数に入れる。
    SELECT
      user_id, game_id, started_at, 1 AS is_cleared,
      -- elapsedMs は遊び方を開いていた時間を除いてあり、how_to_play_ms を引くと二重になる。
      COALESCE(
        completed_at - started_at - away_ms - how_to_play_ms,
        json_extract(payload, '$.performance.elapsedMs'),
        completed_at - started_at
      ) AS think_ms
    FROM play_records
    UNION ALL
    SELECT
      user_id, game_id, started_at, 0,
      abandoned_at - started_at - COALESCE(away_ms, 0) - COALESCE(how_to_play_ms, 0)
    FROM play_attempts
  )
  WHERE started_at >= (unixepoch('now', '+9 hours', 'start of day', '-29 days', '-9 hours')) * 1000
  GROUP BY user_id, game_id, started_at
)
SELECT
  date(started_at / 1000, 'unixepoch', '+9 hours') AS day,
  user_id,
  COUNT(*) AS started,
  SUM(is_cleared) AS cleared,
  COUNT(DISTINCT game_id) AS games,
  ROUND(SUM(think_ms) / 60000.0) AS minutes
FROM plays
GROUP BY day, user_id
ORDER BY day DESC, user_id;
