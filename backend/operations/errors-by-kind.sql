-- MAX が1つだけの集計では、ほかの列も MAX の値を持つ行から取られるので、app_revision は最後に起きたときの版になる。
SELECT
  datetime(MAX(occurred_at) / 1000, 'unixepoch', '+9 hours') AS last_occurred,
  COUNT(*) AS reports,
  COUNT(DISTINCT user_id) AS users,
  kind,
  COALESCE(message, name) AS error,
  screen,
  game_id,
  group_concat(DISTINCT COALESCE(os, '?') || ' ' || COALESCE(browser, '?')) AS devices,
  substr(stack, 1, instr(stack || char(10), char(10)) - 1) AS thrown_at,
  app_revision
FROM error_reports
GROUP BY kind, name, message, screen, game_id, thrown_at
ORDER BY reports DESC, last_occurred DESC;
