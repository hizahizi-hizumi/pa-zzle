import { env } from "cloudflare:workers";
import { isMergedInto, resolveUserId, touchUser } from "./user-store";

const now = Date.UTC(2026, 11, 1);
const oneDayMs = 24 * 60 * 60 * 1000;

async function countRows(table: "users" | "identities"): Promise<number> {
  const count = await env.DB.prepare(
    `SELECT COUNT(*) AS count FROM ${table}`,
  ).first<number>("count");
  return count ?? 0;
}

afterEach(async () => {
  await env.DB.prepare("DELETE FROM users").run();
});

describe("resolveUserId", () => {
  test("同じ sub には、いつも同じ利用者を返すこと", async () => {
    const first = await resolveUserId(env.DB, "player-1", now);
    const second = await resolveUserId(env.DB, "player-1", now + 1);
    const userCount = await countRows("users");

    expect(second).toBe(first);
    expect(userCount).toBe(1);
  });

  test("別の sub には別の利用者を返すこと", async () => {
    const first = await resolveUserId(env.DB, "player-1", now);
    const second = await resolveUserId(env.DB, "player-2", now);

    expect(second).not.toBe(first);
  });

  test("初めての送信が重なっても、利用者を1人だけ作ること", async () => {
    const userIds = await Promise.all(
      Array.from({ length: 5 }, () => resolveUserId(env.DB, "player-1", now)),
    );
    const userCount = await countRows("users");
    const identityCount = await countRows("identities");

    expect(new Set(userIds).size).toBe(1);
    expect(userCount).toBe(1);
    expect(identityCount).toBe(1);
  });
});

describe("isMergedInto", () => {
  let previousUserId: string;
  let userId: string;

  beforeEach(async () => {
    previousUserId = await resolveUserId(env.DB, "previous", now);
    userId = await resolveUserId(env.DB, "current", now);
  });

  test("まとめていない利用者を、まとめ済みとしないこと", async () => {
    const merged = await isMergedInto(env.DB, previousUserId, userId);

    expect(merged).toBe(false);
  });

  describe("利用者をまとめてある場合", () => {
    beforeEach(async () => {
      await env.DB.prepare("UPDATE users SET merged_into = ?1 WHERE id = ?2")
        .bind(userId, previousUserId)
        .run();
    });

    test("まとめた先の利用者だけを、まとめ済みとすること", async () => {
      const merged = await isMergedInto(env.DB, previousUserId, userId);
      const reversed = await isMergedInto(env.DB, userId, previousUserId);

      expect(merged).toBe(true);
      expect(reversed).toBe(false);
    });
  });
});

describe("touchUser", () => {
  let userId: string;

  beforeEach(async () => {
    userId = await resolveUserId(env.DB, "player-1", now);
  });

  test.each([
    ["1日たつ前は更新しない", now + oneDayMs - 1, now],
    ["1日たったら更新する", now + oneDayMs, now + oneDayMs],
  ])("最後に使った時刻を、%sこと", async (_name, usedAt, expected) => {
    await touchUser(env.DB, userId, usedAt).run();
    const lastSeenAt = await env.DB.prepare(
      "SELECT last_seen_at FROM users",
    ).first("last_seen_at");

    expect(lastSeenAt).toBe(expected);
  });
});
