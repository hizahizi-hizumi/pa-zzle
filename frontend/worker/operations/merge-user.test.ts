import { env } from "cloudflare:workers";
import type {
  SyncCursor,
  SyncRequest,
} from "@/features/records/sync/sync-contract";
import { resolveUserId } from "../auth/user-store";
import { syncPlayData } from "../sync/sync-play-data";
import mergeUserSql from "./merge-user.sql?raw";
import {
  createAttempt,
  createClient,
  createErrorReport,
  createRecord,
  now,
  prepareOperation,
  readUserRows,
  runOperation,
  save,
  type UserRows,
} from "./operation-testing";

function sync(player: string, sent: Partial<SyncRequest>) {
  const request = new Request("https://app.example.com/api/v1/sync", {
    method: "POST",
    body: JSON.stringify({
      ownerUserId: null,
      records: [],
      attempts: [],
      cursor: { records: 0, attempts: 0 },
      ...sent,
    }),
  });
  return syncPlayData(request, env, player, now);
}

afterEach(async () => {
  await env.DB.prepare("DELETE FROM users").run();
});

describe("同じ人の記録が2人の利用者に分かれている場合", () => {
  const startedAt = now - 3_600_000;
  const context = {
    clientId: "client",
    appRevision: "abc1234",
    awayMs: 1,
    howToPlayMs: 2,
  };
  const sharedRecord = createRecord({ startedAt });
  const keptRecord = createRecord({ startedAt: startedAt + 1 });
  const duplicateRecord = createRecord({ startedAt: startedAt + 2, context });
  const olderAttempt = createAttempt({
    startedAt: startedAt + 3,
    playedMs: 100,
  });
  const newerAttempt = createAttempt({
    startedAt: startedAt + 3,
    playedMs: 900,
    context,
  });
  let keptId: string;
  let duplicateId: string;
  let otherId: string;
  let others: UserRows;
  let caughtUp: SyncCursor;

  function merge() {
    return runOperation(mergeUserSql, {
      kept_id: keptId,
      duplicate_id: duplicateId,
    });
  }

  beforeEach(async () => {
    keptId = await resolveUserId(env.DB, "kept", now);
    duplicateId = await resolveUserId(env.DB, "duplicate", now);
    otherId = await resolveUserId(env.DB, "other", now);
    await save(duplicateId, {
      records: [sharedRecord, duplicateRecord],
      attempts: [newerAttempt],
      errors: [
        createErrorReport("shared-report"),
        createErrorReport("duplicate-report"),
      ],
    });
    await save(
      duplicateId,
      { clients: [createClient("client", { osVersion: "27" })] },
      now + 1,
    );
    for (const userId of [otherId, keptId]) {
      await save(userId, {
        records: [sharedRecord, keptRecord],
        attempts: [olderAttempt],
        clients: [createClient("client")],
        errors: [createErrorReport("shared-report")],
      });
    }
    others = await readUserRows(otherId);
    caughtUp = (await sync("kept", {})).changes.cursor;
  });

  test("取り込みの目印が進んだ別の端末に、移した記録と新しいほうの試行が届くこと", async () => {
    await merge();
    const { changes } = await sync("kept", {
      ownerUserId: keptId,
      cursor: caughtUp,
    });

    expect(changes.records).toEqual([duplicateRecord]);
    expect(changes.attempts).toEqual([newerAttempt]);
  });

  test("まとめた先に、両方の記録・試行・端末・不具合を重ねずに残すこと", async () => {
    await merge();
    const rows = await readUserRows(keptId);

    expect(rows.play_records).toMatchObject([
      { record_id: sharedRecord.id },
      { record_id: keptRecord.id },
      { record_id: duplicateRecord.id },
    ]);
    expect(rows.play_attempts).toHaveLength(1);
    expect(rows.clients).toMatchObject([
      { id: "client", first_seen_at: now, os_version: "27" },
    ]);
    expect(rows.error_reports).toHaveLength(2);
  });

  test("まとめた利用者には、行き先のほかに何も残さないこと", async () => {
    const merged = await merge();
    const rows = await readUserRows(duplicateId);

    expect(merged).toEqual([{ id: duplicateId, merged_into: keptId }]);
    expect(rows).toMatchObject({
      users: [{ merged_into: keptId }],
      identities: [],
      play_records: [],
      play_attempts: [],
      clients: [],
      error_reports: [],
    });
  });

  test("ほかの人の行を変えないこと", async () => {
    await merge();
    const rows = await readUserRows(otherId);

    expect(rows).toEqual(others);
  });

  test("どちらのログインでも、まとめた先の利用者になること", async () => {
    await merge();
    const userIds = await Promise.all(
      ["kept", "duplicate"].map((player) => resolveUserId(env.DB, player, now)),
    );

    expect(userIds).toEqual([keptId, keptId]);
  });

  test.each([
    ["書き入れ忘れた ID", () => ["{duplicate_id}", "{kept_id}"]],
    ["2つとも同じ ID", () => [keptId, keptId]],
    ["まとめるほうが無い ID", () => [duplicateId.slice(1), keptId]],
    ["残すほうが無い ID", () => [duplicateId, keptId.slice(1)]],
  ])("%sでは、何も変えないこと", async (_name, getIds) => {
    const [duplicate_id = "", kept_id = ""] = getIds();
    const before = await readUserRows();
    const merged = await runOperation(mergeUserSql, { duplicate_id, kept_id });
    const after = await readUserRows();

    expect(merged).toEqual([]);
    expect(after).toEqual(before);
  });

  describe("まとめた先の試行のほうが新しい場合", () => {
    const newestAttempt = createAttempt({
      startedAt: startedAt + 3,
      playedMs: 2000,
    });

    beforeEach(async () => {
      await save(keptId, { attempts: [newestAttempt] });
    });

    test("まとめた先の試行を変えないこと", async () => {
      const { play_attempts: before } = await readUserRows(keptId);
      await merge();
      const { play_attempts: after } = await readUserRows(keptId);

      expect(after).toEqual(before);
    });
  });

  test.each([
    ["同じ2つの ID", () => [duplicateId, keptId]],
    ["逆にした2つの ID", () => [keptId, duplicateId]],
    ["別の人へまとめ直す ID", () => [duplicateId, otherId]],
  ])(
    "まとめた後に、%sでもう一度流しても、何も変えないこと",
    async (_name, getIds) => {
      const [duplicate_id = "", kept_id = ""] = getIds();
      await merge();
      const before = await readUserRows();
      const merged = await runOperation(mergeUserSql, {
        duplicate_id,
        kept_id,
      });
      const after = await readUserRows();

      expect(merged).toEqual([]);
      expect(after).toEqual(before);
    },
  );

  test("まとめた先をさらに別の利用者へまとめても、最初の利用者が持ち主の端末を受け入れること", async () => {
    const latestId = await resolveUserId(env.DB, "latest", now);
    await merge();
    await runOperation(mergeUserSql, {
      kept_id: latestId,
      duplicate_id: keptId,
    });
    const { userId, changes } = await sync("duplicate", {
      ownerUserId: duplicateId,
    });

    expect(userId).toBe(latestId);
    expect(changes.records).toHaveLength(3);
  });

  describe("まとめる間にも、まとめる利用者の端末から送信が届く場合", () => {
    const arrivals = prepareOperation(mergeUserSql).map((_, index) => {
      const play = { startedAt: startedAt + 100 + index };
      return {
        record: createRecord(play),
        attempt: createAttempt({ ...play, playedMs: 100 }),
        changedAttempt: createAttempt({ ...play, playedMs: 5000 }),
      };
    });

    beforeEach(async () => {
      await save(duplicateId, {
        attempts: arrivals.map(({ attempt }) => attempt),
      });
    });

    test("どの文の後に届いた記録と試行も失わず、もう一度流すと移すこと", async () => {
      const ids = { kept_id: keptId, duplicate_id: duplicateId };
      for (const [index, statement] of prepareOperation(
        mergeUserSql,
        ids,
      ).entries()) {
        await statement.run();
        const { record, changedAttempt } = arrivals[index]!;
        await save(duplicateId, {
          records: [record],
          attempts: [changedAttempt],
        });
      }
      await merge();
      const left = await readUserRows(duplicateId);
      const moved = await readUserRows(keptId);

      expect(left).toMatchObject({ play_records: [], play_attempts: [] });
      expect(moved.play_records).toEqual(
        expect.arrayContaining(
          arrivals.map(({ record }) =>
            expect.objectContaining({ record_id: record.id }),
          ),
        ),
      );
      expect(moved.play_attempts).toEqual(
        expect.arrayContaining(
          arrivals.map(({ changedAttempt }) =>
            expect.objectContaining({
              started_at: changedAttempt.startedAt,
              abandoned_at: changedAttempt.abandonment?.abandonedAt,
            }),
          ),
        ),
      );
    });
  });
});
