import { env } from "cloudflare:workers";
import { resolveUserId } from "../auth/user-store";
import {
  createAttempt,
  createRecord,
  runOperation,
  save,
} from "./operation-testing";
import playDaysSql from "./play-days.sql?raw";

afterEach(async () => {
  await env.DB.prepare("DELETE FROM users").run();
});

describe("2人が別々の日に遊んだ場合", () => {
  // 日本では12月2日の5時で、その日までの30日は11月3日の0時に始まる。
  const sql = playDaysSql.replace("'now'", "'2026-12-01 20:00:00'");
  const today = Date.UTC(2026, 11, 1, 15);
  const firstDay = Date.UTC(2026, 10, 2, 15);
  let first: string;
  let second: string;

  beforeEach(async () => {
    first = await resolveUserId(env.DB, "player-1", today);
    second = await resolveUserId(env.DB, "player-2", today);
    await save(first, {
      records: [
        createRecord({ startedAt: firstDay, playedMs: 120_000 }),
        createRecord({ startedAt: firstDay + 1, gameId: "bridges" }),
        createRecord({ startedAt: firstDay - 1 }),
      ],
      attempts: [
        createAttempt({ startedAt: firstDay, playedMs: 1000 }),
        createAttempt({ startedAt: firstDay + 2 }),
      ],
    });
    await save(second, {
      attempts: [createAttempt({ startedAt: today, playedMs: 60_000 })],
    });
  });

  test("今日までの30日を、日本の日付と人ごとに新しい順で返すこと", async () => {
    const rows = await runOperation(sql);

    expect(rows).toEqual([
      {
        day: "2026-12-02",
        user_id: second,
        started: 1,
        cleared: 0,
        games: 1,
        minutes: 1,
      },
      {
        day: "2026-11-03",
        user_id: first,
        started: 3,
        cleared: 2,
        games: 2,
        minutes: 3,
      },
    ]);
  });
});
