import { createProblemId } from "@pa-zzle/shared/problem-id";
import {
  getPlayAttemptUpdatedAt,
  type PlayAttempt,
} from "@pa-zzle/shared/records/play-attempt";
import type {
  PlayContext,
  PlayRecord,
} from "@pa-zzle/shared/records/play-record";
import {
  readSyncedPlayContext,
  type SyncedPlayRecord,
} from "@pa-zzle/shared/records/sync-contract";

type PlayContextRow = {
  client_id: string | null;
  app_revision: string | null;
  away_ms: number | null;
  how_to_play_ms: number | null;
};

export type PlayRecordRow = PlayContextRow & {
  seq: number;
  record_id: string;
  game_id: string;
  started_at: number;
  completed_at: number;
  payload_version: number;
  payload: string;
};

export type PlayAttemptRow = PlayContextRow & {
  seq: number;
  game_id: string;
  started_at: number;
  difficulty: string;
  problem_identity: string;
  abandoned_at: number | null;
  progress: string | null;
  updated_at: number;
};

export function insertPlayRecord(
  db: D1Database,
  userId: string,
  record: SyncedPlayRecord,
  receivedAt: number,
): D1PreparedStatement {
  const context = readSyncedPlayContext(record.context);
  return db
    .prepare(
      `INSERT INTO play_records (
         user_id, record_id, game_id, started_at, completed_at,
         payload_version, payload, problem_id,
         client_id, app_revision, away_ms, how_to_play_ms, received_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)
       ON CONFLICT (user_id, record_id) DO NOTHING`,
    )
    .bind(
      userId,
      record.id,
      record.gameId,
      record.startedAt,
      record.completedAt,
      record.payloadVersion,
      JSON.stringify(record.payload),
      createProblemId(record.payload.problemIdentity),
      context.clientId,
      context.appRevision,
      context.awayMs,
      context.howToPlayMs,
      receivedAt,
    );
}

export function putNewerPlayAttempt(
  db: D1Database,
  userId: string,
  attempt: PlayAttempt,
  receivedAt: number,
): D1PreparedStatement {
  const { gameId, startedAt, start, abandonment } = attempt;
  const context = readSyncedPlayContext(attempt.context);
  return db
    .prepare(
      `INSERT OR REPLACE INTO play_attempts (
         user_id, game_id, started_at, difficulty, problem_identity,
         problem_id, abandoned_at, progress, updated_at,
         client_id, app_revision, away_ms, how_to_play_ms, received_at)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14
       WHERE NOT EXISTS (
         SELECT 1 FROM play_attempts
         WHERE user_id = ?1 AND game_id = ?2 AND started_at = ?3
           AND updated_at >= ?9)`,
    )
    .bind(
      userId,
      gameId,
      startedAt,
      start.difficulty,
      JSON.stringify(start.problemIdentity),
      createProblemId(start.problemIdentity),
      abandonment?.abandonedAt ?? null,
      abandonment && JSON.stringify(abandonment.progress),
      getPlayAttemptUpdatedAt(attempt),
      context.clientId,
      context.appRevision,
      context.awayMs,
      context.howToPlayMs,
      receivedAt,
    );
}

export function selectPlayRecordsAfter(
  db: D1Database,
  userId: string,
  seq: number,
  limit: number,
): D1PreparedStatement {
  return db
    .prepare(
      `SELECT seq, record_id, game_id, started_at, completed_at,
         payload_version, payload,
         client_id, app_revision, away_ms, how_to_play_ms
       FROM play_records WHERE user_id = ?1 AND seq > ?2
       ORDER BY seq LIMIT ?3`,
    )
    .bind(userId, seq, limit);
}

export function selectPlayAttemptsAfter(
  db: D1Database,
  userId: string,
  seq: number,
  limit: number,
): D1PreparedStatement {
  return db
    .prepare(
      `SELECT seq, game_id, started_at, difficulty, problem_identity,
         abandoned_at, progress, updated_at,
         client_id, app_revision, away_ms, how_to_play_ms
       FROM play_attempts WHERE user_id = ?1 AND seq > ?2
       ORDER BY seq LIMIT ?3`,
    )
    .bind(userId, seq, limit);
}

function toPlayContext(row: PlayContextRow): PlayContext {
  return {
    clientId: row.client_id,
    appRevision: row.app_revision,
    awayMs: row.away_ms,
    howToPlayMs: row.how_to_play_ms,
  };
}

export function toPlayRecord(row: PlayRecordRow): PlayRecord {
  return {
    id: row.record_id,
    gameId: row.game_id,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    payloadVersion: row.payload_version,
    payload: JSON.parse(row.payload),
    context: toPlayContext(row),
  };
}

export function toPlayAttempt(row: PlayAttemptRow): PlayAttempt {
  return {
    gameId: row.game_id,
    startedAt: row.started_at,
    start: {
      difficulty: row.difficulty,
      problemIdentity: JSON.parse(row.problem_identity),
    },
    abandonment:
      row.abandoned_at === null || row.progress === null
        ? null
        : {
            abandonedAt: row.abandoned_at,
            progress: JSON.parse(row.progress),
          },
    updatedAt: row.updated_at,
    context: toPlayContext(row),
  };
}
