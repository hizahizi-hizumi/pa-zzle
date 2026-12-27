import { env } from "cloudflare:workers";
import { resolveUserId } from "../auth/user-store";
import {
  createAttempt,
  createRecord,
  now,
  runOperation,
  save,
} from "./operation-testing";
import playsByGameSql from "./plays-by-game.sql?raw";

afterEach(async () => {
  await env.DB.prepare("DELETE FROM users").run();
});

describe("2人がクリア・離脱・始めたままのプレイを残した場合", () => {
  const startedAt = now - 3_600_000;
  const context = {
    clientId: "client",
    appRevision: "abc1234",
    awayMs: 30_000,
    howToPlayMs: 10_000,
  };

  beforeEach(async () => {
    const first = await resolveUserId(env.DB, "player-1", now);
    const second = await resolveUserId(env.DB, "player-2", now);
    await save(first, {
      records: [
        // 遊んだ状況の無い古い記録。
        createRecord({ startedAt, playedMs: 70_000, elapsedMs: 60_000 }),
        // elapsedMs は、遊び方を開いていた時間を除いてある。
        createRecord({
          startedAt: startedAt + 1,
          playedMs: 140_000,
          elapsedMs: 130_000,
          context,
        }),
        createRecord({ startedAt: startedAt + 2, playedMs: 900_000 }),
        createRecord({ startedAt: startedAt + 6, difficulty: "5" }),
      ],
      attempts: [
        createAttempt({ startedAt, playedMs: 5000 }),
        createAttempt({ startedAt: startedAt + 3, playedMs: 20_000 }),
        createAttempt({ startedAt: startedAt + 4 }),
      ],
    });
    await save(second, {
      records: [createRecord({ startedAt, playedMs: 120_000 })],
      attempts: [
        createAttempt({ startedAt: startedAt + 5, playedMs: 100_000, context }),
        createAttempt({ startedAt, gameId: "bridges" }),
      ],
    });
  });

  test("ゲームと難易度ごとに、1つのプレイを1回だけ数え、考えた時間の中央値を返すこと", async () => {
    const rows = await runOperation(playsByGameSql);

    expect(rows).toEqual([
      {
        game_id: "bridges",
        difficulty: "3",
        users: 1,
        started: 1,
        cleared: 0,
        abandoned: 0,
        unended: 1,
        median_clear_sec: null,
        median_abandon_sec: null,
      },
      {
        game_id: "nanpure",
        difficulty: "3",
        users: 2,
        started: 7,
        cleared: 4,
        abandoned: 2,
        unended: 1,
        median_clear_sec: 110,
        median_abandon_sec: 40,
      },
      {
        game_id: "nanpure",
        difficulty: "5",
        users: 1,
        started: 1,
        cleared: 1,
        abandoned: 0,
        unended: 0,
        median_clear_sec: 60,
        median_abandon_sec: null,
      },
    ]);
  });
});
