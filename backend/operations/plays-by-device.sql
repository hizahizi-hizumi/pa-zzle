WITH plays AS (
  -- MAX が1つだけの集計では、ほかの列も MAX の値を持つ行から取られるので、クリアした記録があればそれが残る。
  SELECT user_id, game_id, started_at, client_id, think_ms, MAX(is_cleared) AS is_cleared
  FROM (
    -- 端末はクリアした試行を送らないことがあるので、記録も始めた数に入れる。
    SELECT
      user_id, game_id, started_at, client_id, 1 AS is_cleared,
      -- elapsedMs は遊び方を開いていた時間を除いてあり、how_to_play_ms を引くと二重になる。
      COALESCE(
        completed_at - started_at - away_ms - how_to_play_ms,
        json_extract(payload, '$.performance.elapsedMs'),
        completed_at - started_at
      ) AS think_ms
    FROM play_records
    UNION ALL
    SELECT
      user_id, game_id, started_at, client_id, 0,
      abandoned_at - started_at - COALESCE(away_ms, 0) - COALESCE(how_to_play_ms, 0)
    FROM play_attempts
  )
  GROUP BY user_id, game_id, started_at
),
devices AS (
  SELECT
    plays.*,
    CASE
      WHEN c.id IS NULL THEN '不明'
      ELSE COALESCE(c.os, '?') || ' ' || COALESCE(c.browser, '?')
        || CASE c.display_mode WHEN 'standalone' THEN '（ホーム画面から）' ELSE '' END
    END AS device
  FROM plays
  LEFT JOIN clients AS c ON c.user_id = plays.user_id AND c.id = plays.client_id
),
ranked AS (
  SELECT
    *,
    ROW_NUMBER() OVER (
      PARTITION BY game_id, device, is_cleared ORDER BY think_ms NULLS LAST
    ) AS place,
    COUNT(think_ms) OVER (PARTITION BY game_id, device, is_cleared) AS timed
  FROM devices
)
SELECT
  game_id,
  device,
  COUNT(DISTINCT user_id) AS users,
  COUNT(*) AS started,
  SUM(is_cleared) AS cleared,
  COUNT(*) FILTER (WHERE NOT is_cleared AND think_ms IS NOT NULL) AS abandoned,
  COUNT(*) FILTER (WHERE NOT is_cleared AND think_ms IS NULL) AS unended,
  -- 中央の1件か2件の平均。
  ROUND(AVG(think_ms) FILTER (
    WHERE is_cleared AND place IN ((timed + 1) / 2, (timed + 2) / 2)) / 1000) AS median_clear_sec,
  ROUND(AVG(think_ms) FILTER (
    WHERE NOT is_cleared AND place IN ((timed + 1) / 2, (timed + 2) / 2)) / 1000) AS median_abandon_sec
FROM ranked
GROUP BY game_id, device
ORDER BY game_id, device;
