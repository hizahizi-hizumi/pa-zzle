import { env } from "cloudflare:workers";
import { resolveUserId } from "../auth/user-store";
import {
  createAttempt,
  createClient,
  createErrorReport,
  createRecord,
  now,
  runOperation,
  save,
} from "./operation-testing";
import showUserSql from "./show-user.sql?raw";

afterEach(async () => {
  await env.DB.prepare("DELETE FROM users").run();
});

describe("まとめた利用者と、ほかの人がいる場合", () => {
  const startedAt = now - 3_600_000;

  let userId: string;
  let previousUserId: string;

  beforeEach(async () => {
    userId = await resolveUserId(env.DB, "access-1", now);
    previousUserId = await resolveUserId(env.DB, "access-previous", now);
    await env.DB.prepare("UPDATE users SET merged_into = ?1 WHERE id = ?2")
      .bind(userId, previousUserId)
      .run();
    const otherId = await resolveUserId(env.DB, "access-2", now);
    for (const id of [userId, otherId]) {
      await save(id, {
        records: [
          createRecord({ startedAt }),
          createRecord({ startedAt: startedAt - 1000, gameId: "bridges" }),
        ],
        attempts: [createAttempt({ startedAt: startedAt + 1 })],
        clients: [createClient("client")],
        errors: [createErrorReport("report")],
      });
    }
  });

  test.each([
    ["記録ID", () => userId],
    ["まとめる前の記録ID", () => previousUserId],
    ["Access の ID", () => "access-1"],
  ])(
    "%sから、その人の利用者だけを件数と一緒に返すこと",
    async (_name, getId) => {
      const rows = await runOperation(showUserSql, { id: getId() });

      expect(rows).toEqual([
        {
          id: userId,
          merged_into: null,
          created: "2026-12-01 09:00:00",
          last_seen: "2026-12-01 09:00:00",
          access_ids: "access-1",
          records: 2,
          attempts: 1,
          devices: 1,
          errors: 1,
          last_cleared: "nanpure 2026-12-01 08:01:00",
        },
        expect.objectContaining({
          id: previousUserId,
          merged_into: userId,
          records: 0,
          last_cleared: null,
        }),
      ]);
    },
  );
});
