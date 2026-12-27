import { env } from "cloudflare:workers";
import { resolveUserId } from "../auth/user-store";
import deleteUserSql from "./delete-user.sql?raw";
import {
  createAttempt,
  createClient,
  createErrorReport,
  createRecord,
  now,
  readUserRows,
  runOperation,
  save,
  type UserRows,
} from "./operation-testing";

async function createPlayer(player: string): Promise<string> {
  const startedAt = now - 3_600_000;
  const userId = await resolveUserId(env.DB, player, now);
  await save(userId, {
    records: [createRecord({ startedAt })],
    attempts: [createAttempt({ startedAt: startedAt + 1, playedMs: 1000 })],
    clients: [createClient("client")],
    errors: [createErrorReport("report")],
  });
  return userId;
}

afterEach(async () => {
  await env.DB.prepare("DELETE FROM users").run();
});

describe("記録のある利用者が3人いる場合", () => {
  let userId: string;
  let previousUserId: string;
  let otherUserId: string;
  let others: UserRows;

  beforeEach(async () => {
    userId = await createPlayer("player-1");
    previousUserId = await createPlayer("player-1-previous");
    otherUserId = await createPlayer("player-2");
    others = await readUserRows(otherUserId);
  });

  test("1人を消すと、その人の行だけがすべての表から消えること", async () => {
    const deleted = await runOperation(deleteUserSql, { id: userId });
    const remaining = await readUserRows(userId);
    const remainingOthers = await readUserRows(otherUserId);

    expect(deleted).toEqual([{ id: userId }]);
    expect(Object.values(remaining).flat()).toEqual([]);
    expect(remainingOthers).toEqual(others);
    expect(Object.values(others).map((rows) => rows.length)).toEqual([
      1, 1, 1, 1, 1, 1,
    ]);
  });

  test.each([
    ["空の ID", () => ""],
    ["1文字足りない ID", () => userId.slice(1)],
  ])("%sでは、誰の行も消さないこと", async (_name, getId) => {
    const before = await readUserRows();
    const deleted = await runOperation(deleteUserSql, { id: getId() });
    const after = await readUserRows();

    expect(deleted).toEqual([]);
    expect(after).toEqual(before);
  });

  describe("ほかの利用者へまとめてある場合", () => {
    beforeEach(async () => {
      await env.DB.prepare("UPDATE users SET merged_into = ?1 WHERE id = ?2")
        .bind(userId, previousUserId)
        .run();
    });

    test("まとめる前の ID を渡しても、まとめた先ごと消すこと", async () => {
      await runOperation(deleteUserSql, { id: previousUserId });
      const remaining = await readUserRows();

      expect(remaining).toEqual(others);
    });
  });
});
