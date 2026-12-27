import { env } from "cloudflare:workers";
import type { PlayAttempt } from "@pa-zzle/shared/records/play-attempt";
import type { SyncedPlayRecord } from "@pa-zzle/shared/records/sync-contract";
import { resolveUserId } from "../auth/user-store";
import { insertPlayRecord, putNewerPlayAttempt } from "./play-data-store";

const now = Date.UTC(2026, 11, 1);
const startedAt = now - 60_000;
const problemIdentity = { generatorVersion: "1", seed: "seed" };
let userId: string;

beforeEach(async () => {
  userId = await resolveUserId(env.DB, "player-1", now);
});

afterEach(async () => {
  await env.DB.prepare("DELETE FROM users").run();
});

describe("insertPlayRecord", () => {
  const record: SyncedPlayRecord = {
    id: "record-1",
    gameId: "nanpure",
    startedAt,
    completedAt: now,
    payloadVersion: 1,
    payload: { difficulty: "3", problemIdentity },
  };
  const recordWithoutGame = {
    ...record,
    gameId: null,
  } as unknown as SyncedPlayRecord;

  test("記録に問題 ID と難易度の列を付けること", async () => {
    await insertPlayRecord(env.DB, userId, record, now).run();
    const saved = await env.DB.prepare(
      "SELECT problem_id, difficulty, received_at FROM play_records",
    ).first();

    expect(saved).toEqual({
      problem_id: expect.stringMatching(/^[0-9a-v]{10}$/),
      difficulty: "3",
      received_at: now,
    });
  });

  test("表の制約に反する記録を、黙って捨てずに失敗すること", async () => {
    const act = () =>
      insertPlayRecord(env.DB, userId, recordWithoutGame, now).run();

    await expect(act).rejects.toThrow("NOT NULL constraint failed");
  });

  describe("同じ記録を保存してある場合", () => {
    beforeEach(async () => {
      await insertPlayRecord(env.DB, userId, record, now).run();
    });

    test("1件のままにし、最初の内容を残すこと", async () => {
      await insertPlayRecord(
        env.DB,
        userId,
        { ...record, payloadVersion: 9 },
        now,
      ).run();
      const saved = await env.DB.prepare(
        "SELECT record_id, payload_version FROM play_records",
      ).all();

      expect(saved.results).toEqual([
        { record_id: "record-1", payload_version: 1 },
      ]);
    });
  });
});

describe("putNewerPlayAttempt", () => {
  const savedUpdatedAt = startedAt + 2;
  const attemptWithoutDifficulty = {
    gameId: "nanpure",
    startedAt,
    start: { difficulty: null, problemIdentity },
    abandonment: null,
  } as unknown as PlayAttempt;

  function createAttempt(filledCount: number, updatedAt: number): PlayAttempt {
    return {
      gameId: "nanpure",
      startedAt,
      start: { difficulty: "3", problemIdentity },
      abandonment: { abandonedAt: startedAt, progress: { filledCount } },
      updatedAt,
    };
  }

  test("表の制約に反する試行を、黙って捨てずに失敗すること", async () => {
    const act = () =>
      putNewerPlayAttempt(env.DB, userId, attemptWithoutDifficulty, now).run();

    await expect(act).rejects.toThrow("NOT NULL constraint failed");
  });

  describe("同じ試行を保存してある場合", () => {
    beforeEach(async () => {
      await putNewerPlayAttempt(
        env.DB,
        userId,
        createAttempt(3, savedUpdatedAt),
        now,
      ).run();
    });

    test.each([
      ["新しい状態で置き換える", savedUpdatedAt + 1, 7, savedUpdatedAt + 1],
      ["古い状態では置き換えない", savedUpdatedAt - 1, 3, savedUpdatedAt],
      ["同じ時刻の状態では置き換えない", savedUpdatedAt, 3, savedUpdatedAt],
    ])("%sこと", async (_name, updatedAt, filledCount, expectedUpdatedAt) => {
      await putNewerPlayAttempt(
        env.DB,
        userId,
        createAttempt(7, updatedAt),
        now,
      ).run();
      const saved = await env.DB.prepare(
        "SELECT progress, updated_at FROM play_attempts",
      ).all();

      expect(saved.results).toEqual([
        {
          progress: JSON.stringify({ filledCount }),
          updated_at: expectedUpdatedAt,
        },
      ]);
    });
  });
});
