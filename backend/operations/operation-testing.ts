import { env } from "cloudflare:workers";
import type { ErrorReport } from "@pa-zzle/shared/error-reports/error-report-contract";
import type { PlayAttempt } from "@pa-zzle/shared/records/play-attempt";
import type { PlayContext } from "@pa-zzle/shared/records/play-record";
import type { SyncedPlayRecord } from "@pa-zzle/shared/records/sync-contract";
import {
  type IdentifiedClient,
  insertErrorReport,
  putClient,
} from "../errors/error-report-store";
import { insertPlayRecord, putNewerPlayAttempt } from "../sync/play-data-store";

export const now = Date.UTC(2026, 11, 1);

const problemIdentity = {
  generatorVersion: "1",
  seed: "seed",
  conditions: { size: 9 },
};

type PlayValues = {
  gameId?: string;
  difficulty?: string;
  startedAt: number;
  context?: PlayContext;
};

export function createRecord({
  gameId = "nanpure",
  difficulty = "3",
  startedAt,
  playedMs = 60_000,
  elapsedMs = playedMs,
  context,
}: PlayValues & { playedMs?: number; elapsedMs?: number }): SyncedPlayRecord {
  const payload = { difficulty, problemIdentity, performance: { elapsedMs } };
  return {
    id: `${gameId}:${startedAt}`,
    gameId,
    startedAt,
    completedAt: startedAt + playedMs,
    payloadVersion: 1,
    payload,
    context,
  };
}

export function createAttempt({
  gameId = "nanpure",
  difficulty = "3",
  startedAt,
  playedMs = null,
  updatedAt = startedAt + (playedMs ?? 0),
  context,
}: PlayValues & {
  /** 始めたままの試行は null。 */
  playedMs?: number | null;
  updatedAt?: number;
}): PlayAttempt {
  return {
    gameId,
    startedAt,
    start: { difficulty, problemIdentity },
    abandonment:
      playedMs === null
        ? null
        : { abandonedAt: startedAt + playedMs, progress: { filledCount: 1 } },
    updatedAt,
    context,
  };
}

const device: IdentifiedClient["device"] = {
  os: "iOS",
  osVersion: "26",
  browser: "Safari",
  browserVersion: "26",
  viewportWidth: 393,
  viewportHeight: 659,
  devicePixelRatio: 3,
  touch: true,
  displayMode: "browser",
};

export function createClient(
  id: string,
  changed: Partial<IdentifiedClient["device"]> = {},
): IdentifiedClient {
  return { id, appRevision: "abc1234", device: { ...device, ...changed } };
}

export function createErrorReport(
  id: string,
  changed: Partial<ErrorReport> = {},
): ErrorReport {
  return {
    ...device,
    id,
    occurredAt: now,
    appRevision: "abc1234",
    kind: "render",
    name: "TypeError",
    message: null,
    codeLocations: ["/assets/index-B1.js:1:200", "/assets/index-B1.js:1:300"],
    screen: "play",
    gameId: "nanpure",
    problemId: null,
    ...changed,
  };
}

export async function save(
  userId: string,
  saved: {
    records?: readonly SyncedPlayRecord[];
    attempts?: readonly PlayAttempt[];
    clients?: readonly IdentifiedClient[];
    errors?: readonly ErrorReport[];
  },
  receivedAt = now,
): Promise<void> {
  await env.DB.batch([
    ...(saved.records ?? []).map((record) =>
      insertPlayRecord(env.DB, userId, record, receivedAt),
    ),
    ...(saved.attempts ?? []).map((attempt) =>
      putNewerPlayAttempt(env.DB, userId, attempt, receivedAt),
    ),
    ...(saved.clients ?? []).map((client) =>
      putClient(env.DB, userId, client, receivedAt),
    ),
    ...(saved.errors ?? []).map((report) =>
      insertErrorReport(env.DB, userId, null, report, receivedAt, {
        since: 0,
        count: 100,
      }),
    ),
  ]);
}

/** 手順書の `sed` と同じように ID を書き入れ、文ごとに分ける。 */
export function prepareOperation(
  sql: string,
  ids: Readonly<Record<string, string>> = {},
): D1PreparedStatement[] {
  const filled = Object.entries(ids).reduce(
    (text, [name, id]) => text.replaceAll(`{${name}}`, id),
    sql,
  );
  return filled
    .split(/;\s*(?:\n|$)/)
    .filter((statement) => statement.trim() !== "")
    .map((statement) => env.DB.prepare(statement));
}

/** すべての文が返した行を、文の順に並べて返す。 */
export async function runOperation(
  sql: string,
  ids?: Readonly<Record<string, string>>,
): Promise<Record<string, unknown>[]> {
  const results = await env.DB.batch<Record<string, unknown>>(
    prepareOperation(sql, ids),
  );
  return results.flatMap(({ results: rows }) => rows);
}

const userTables = {
  users: "id",
  identities: "user_id",
  play_records: "user_id",
  play_attempts: "user_id",
  clients: "user_id",
  error_reports: "user_id",
} as const;

export type UserRows = Record<keyof typeof userTables, unknown[]>;

/** `userId` を渡さなければ、全員分の行を返す。 */
export async function readUserRows(userId?: string): Promise<UserRows> {
  const tables = Object.entries(userTables);
  const results = await env.DB.batch(
    tables.map(([table, column]) =>
      env.DB.prepare(
        `SELECT * FROM ${table} WHERE ?1 IS NULL OR ${column} = ?1 ORDER BY rowid`,
      ).bind(userId ?? null),
    ),
  );
  return Object.fromEntries(
    tables.map(([table], index) => [table, results[index]?.results ?? []]),
  ) as UserRows;
}
