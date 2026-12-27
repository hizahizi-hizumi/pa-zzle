import type {
  ClientDevice,
  ErrorReport,
  ReportingClient,
} from "@pa-zzle/shared/error-reports/error-report-contract";

export type IdentifiedClient = ReportingClient & { id: string };

/** `os` から `display_mode` までの列の並びにそろえる。 */
function toDeviceValues(device: ClientDevice): (string | number | null)[] {
  return [
    device.os,
    device.osVersion,
    device.browser,
    device.browserVersion,
    device.viewportWidth,
    device.viewportHeight,
    device.devicePixelRatio,
    device.touch === null ? null : Number(device.touch),
    device.displayMode,
  ];
}

export function putClient(
  db: D1Database,
  userId: string,
  { id, appRevision, device }: IdentifiedClient,
  now: number,
): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO clients (
         user_id, id, first_seen_at, last_seen_at, app_revision,
         os, os_version, browser, browser_version,
         viewport_width, viewport_height, device_pixel_ratio,
         touch, display_mode)
       VALUES (?1, ?2, ?3, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)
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
         display_mode = excluded.display_mode`,
    )
    .bind(userId, id, now, appRevision, ...toDeviceValues(device));
}

/** `limit.since` より後に届いた同じ利用者の報告が `limit.count` 件あれば、足さない。 */
export function insertErrorReport(
  db: D1Database,
  userId: string,
  clientId: string | null,
  report: ErrorReport,
  receivedAt: number,
  limit: { since: number; count: number },
): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO error_reports (
         id, user_id, client_id, app_revision, occurred_at, received_at,
         kind, name, message, stack, screen, game_id, problem_id,
         os, os_version, browser, browser_version,
         viewport_width, viewport_height, device_pixel_ratio,
         touch, display_mode)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13,
         ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?22
       WHERE (
         SELECT COUNT(*) FROM error_reports
         WHERE user_id = ?2 AND received_at > ?23) < ?24
       ON CONFLICT (user_id, id) DO NOTHING`,
    )
    .bind(
      report.id,
      userId,
      clientId,
      report.appRevision,
      report.occurredAt,
      receivedAt,
      report.kind,
      report.name,
      report.message,
      report.codeLocations.join("\n") || null,
      report.screen,
      report.gameId,
      report.problemId,
      ...toDeviceValues(report),
      limit.since,
      limit.count,
    );
}

export function deleteErrorReportsReceivedBefore(
  db: D1Database,
  time: number,
): D1PreparedStatement {
  return db
    .prepare("DELETE FROM error_reports WHERE received_at < ?1")
    .bind(time);
}
