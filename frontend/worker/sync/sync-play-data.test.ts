import { env } from "cloudflare:workers";
import type { PlayAttempt } from "@/features/records/play-attempt";
import {
  SYNC_CHANGES_MAX,
  SYNC_ITEMS_MAX,
  type SyncCursor,
  type SyncedPlayRecord,
  type SyncRequest,
  type SyncResponse,
} from "@/features/records/sync/sync-contract";
import { resolveUserId } from "../auth/user-store";
import { insertPlayRecord, putNewerPlayAttempt } from "./play-data-store";
import { syncPlayData } from "./sync-play-data";

const now = Date.UTC(2026, 11, 1);
const startedAt = now - 60_000;
const problemIdentity = {
  generatorVersion: "1",
  seed: "seed",
  conditions: { size: 9 },
};
const context = {
  clientId: "client",
  appRevision: "abc123",
  awayMs: 10,
  howToPlayMs: 20,
};
const fromStart: SyncCursor = { records: 0, attempts: 0 };

function createRecord(id: string): SyncedPlayRecord {
  return {
    id,
    gameId: "nanpure",
    startedAt,
    completedAt: startedAt + 1000,
    payloadVersion: 2,
    payload: { difficulty: "3", problemIdentity },
    context,
  };
}

function createAttempt(
  filledCount: number | null,
  updatedAt: number,
): PlayAttempt {
  return {
    gameId: "nanpure",
    startedAt,
    start: { difficulty: "3", problemIdentity },
    abandonment:
      filledCount === null
        ? null
        : { abandonedAt: startedAt + 500, progress: { filledCount } },
    updatedAt,
    context,
  };
}

async function save(
  userId: string,
  saved: {
    records?: readonly SyncedPlayRecord[];
    attempts?: readonly PlayAttempt[];
  },
): Promise<void> {
  await env.DB.batch([
    ...(saved.records ?? []).map((record) =>
      insertPlayRecord(env.DB, userId, record, now),
    ),
    ...(saved.attempts ?? []).map((attempt) =>
      putNewerPlayAttempt(env.DB, userId, attempt, now),
    ),
  ]);
}

async function mergeUsers(previousUserId: string, userId: string) {
  await env.DB.prepare("UPDATE users SET merged_into = ?1 WHERE id = ?2")
    .bind(userId, previousUserId)
    .run();
}

async function readLatestCursor(): Promise<SyncCursor> {
  const [records, attempts] = await env.DB.batch<{ seq: number | null }>([
    env.DB.prepare("SELECT MAX(seq) AS seq FROM play_records"),
    env.DB.prepare("SELECT MAX(seq) AS seq FROM play_attempts"),
  ]);
  return {
    records: records?.results[0]?.seq ?? 0,
    attempts: attempts?.results[0]?.seq ?? 0,
  };
}

async function countSaved(): Promise<{ records: number; attempts: number }> {
  const [records, attempts] = await env.DB.batch<{ count: number }>([
    env.DB.prepare("SELECT COUNT(*) AS count FROM play_records"),
    env.DB.prepare("SELECT COUNT(*) AS count FROM play_attempts"),
  ]);
  return {
    records: records?.results[0]?.count ?? 0,
    attempts: attempts?.results[0]?.count ?? 0,
  };
}

function send(player: string, body: unknown): Promise<SyncResponse> {
  const request = new Request("https://app.example.com/api/v1/sync", {
    method: "POST",
    body: JSON.stringify(body),
  });
  return syncPlayData(request, env, player, now);
}

async function createDevice(player: string) {
  const userId = await resolveUserId(env.DB, player, now);
  function sync(sent: Partial<SyncRequest> = {}): Promise<SyncResponse> {
    return send(player, {
      ownerUserId: userId,
      records: [],
      attempts: [],
      cursor: fromStart,
      ...sent,
    });
  }
  return { userId, sync };
}

type Device = Awaited<ReturnType<typeof createDevice>>;

afterEach(async () => {
  await env.DB.prepare("DELETE FROM users").run();
});

describe("syncPlayData", () => {
  const record = createRecord("record-1");
  const attempt = createAttempt(3, startedAt + 502);
  let device: Device;

  beforeEach(async () => {
    device = await createDevice("player-1");
  });

  test("持ち主の決まっていない端末に、本人の利用者 ID を返すこと", async () => {
    const { userId } = await device.sync({ ownerUserId: null });

    expect(userId).toBe(device.userId);
  });

  test("届いた記録と試行を保存し、送った形のまま返すこと", async () => {
    const { rejected, changes } = await device.sync({
      records: [record],
      attempts: [attempt],
    });

    expect(rejected).toEqual([]);
    expect(changes.records).toEqual([record]);
    expect(changes.attempts).toEqual([attempt]);
    expect(changes.hasMore).toBe(false);
  });

  describe("だめな項目が混ざっている場合", () => {
    const records = [record, null, createRecord("record-2")];
    const attempts = [{ ...attempt, gameId: "" }];

    test("だめな項目だけを位置つきで返し、残りを保存すること", async () => {
      const { rejected } = await device.sync({ records, attempts });
      const saved = await countSaved();

      expect(rejected).toEqual([
        { kind: "record", index: 1, reason: "invalid" },
        { kind: "attempt", index: 0, reason: "invalid" },
      ]);
      expect(saved).toEqual({ records: 2, attempts: 0 });
    });
  });

  describe("項目が多すぎる場合", () => {
    const records = Array.from({ length: SYNC_ITEMS_MAX + 1 }, (_, index) =>
      createRecord(`record-${index}`),
    );

    test("送信を拒むこと", async () => {
      const act = () => device.sync({ records });

      await expect(act).rejects.toMatchObject({ status: 413 });
    });

    test("何も保存しないこと", async () => {
      await device.sync({ records }).catch(() => null);
      const saved = await countSaved();

      expect(saved).toEqual({ records: 0, attempts: 0 });
    });
  });

  test("形の違う本文を拒むこと", async () => {
    const act = () => send("player-1", { records: [] });

    await expect(act).rejects.toMatchObject({ status: 400 });
  });

  describe("記録と試行を保存してある場合", () => {
    let cursor: SyncCursor;

    beforeEach(async () => {
      await save(device.userId, { records: [record], attempts: [attempt] });
      cursor = await readLatestCursor();
    });

    test("同じ送信を繰り返しても、1件のまま返すこと", async () => {
      const { changes } = await device.sync({
        records: [record],
        attempts: [attempt],
      });

      expect(changes.records).toEqual([record]);
      expect(changes.attempts).toEqual([attempt]);
    });

    describe("取り込んだ後に、新しい分が無い場合", () => {
      test("目印を変えずに空で返すこと", async () => {
        const { changes } = await device.sync({ cursor });

        expect(changes).toEqual({
          records: [],
          attempts: [],
          cursor,
          hasMore: false,
        });
      });
    });

    describe("取り込んだ後に、別の端末が記録を足し、試行を変えた場合", () => {
      const added = createRecord("record-2");
      const replaced = createAttempt(5, startedAt + 600);

      beforeEach(async () => {
        await save(device.userId, { records: [added], attempts: [replaced] });
      });

      test("足した記録と、置き換わった試行だけを返すこと", async () => {
        const { changes } = await device.sync({ cursor });

        expect(changes.records).toEqual([added]);
        expect(changes.attempts).toEqual([replaced]);
      });
    });
  });

  describe("一度に返しきれない数の記録と試行がある場合", () => {
    const records = Array.from({ length: SYNC_CHANGES_MAX + 1 }, (_, index) =>
      createRecord(`record-${index}`),
    );
    const attempts = records.map((_, index) => ({
      ...createAttempt(null, startedAt + 1000),
      startedAt: startedAt + index,
    }));

    beforeEach(async () => {
      await save(device.userId, { records, attempts });
    });

    test("続きの目印で、残らず返すこと", async () => {
      const first = (await device.sync()).changes;
      const second = (await device.sync({ cursor: first.cursor })).changes;

      expect(first.hasMore).toBe(true);
      expect(second.hasMore).toBe(false);
      expect([...first.records, ...second.records]).toEqual(records);
      expect([...first.attempts, ...second.attempts]).toEqual(attempts);
    });
  });

  describe("別の利用者が同じ記録と試行を保存してある場合", () => {
    const theirRecord = { ...record, payloadVersion: 9 };
    const theirAttempt = createAttempt(8, startedAt + 9000);
    let other: Device;

    beforeEach(async () => {
      other = await createDevice("player-2");
      await save(other.userId, {
        records: [theirRecord],
        attempts: [theirAttempt],
      });
    });

    test("自分の分だけを保存して返し、相手の分を変えないこと", async () => {
      const mine = await device.sync({
        records: [record],
        attempts: [attempt],
      });
      const theirs = await other.sync();

      expect(mine.changes.records).toEqual([record]);
      expect(mine.changes.attempts).toEqual([attempt]);
      expect(theirs.changes.records).toEqual([theirRecord]);
      expect(theirs.changes.attempts).toEqual([theirAttempt]);
    });

    test("相手が持ち主の端末からの送信を拒むこと", async () => {
      const act = () =>
        device.sync({ ownerUserId: other.userId, records: [record] });

      await expect(act).rejects.toMatchObject({ status: 409 });
    });

    test("相手が持ち主の端末から届いた記録を保存しないこと", async () => {
      await device
        .sync({ ownerUserId: other.userId, records: [record] })
        .catch(() => null);
      const saved = await countSaved();

      expect(saved).toEqual({ records: 1, attempts: 1 });
    });
  });

  describe("まだ利用者のいない人が、別の人の端末から送った場合", () => {
    let body: unknown;

    beforeEach(() => {
      body = {
        ownerUserId: device.userId,
        records: [],
        attempts: [],
        cursor: fromStart,
      };
    });

    test("送信を拒むこと", async () => {
      const act = () => send("newcomer", body);

      await expect(act).rejects.toMatchObject({ status: 409 });
    });

    test("送った人の利用者を作ること", async () => {
      await send("newcomer", body).catch(() => null);
      const created = await env.DB.prepare(
        "SELECT user_id FROM identities WHERE subject = 'newcomer'",
      ).first("user_id");

      expect(created).toEqual(expect.any(String));
      expect(created).not.toBe(device.userId);
    });
  });

  describe("端末の持ち主を今の利用者へまとめてある場合", () => {
    const added = createRecord("record-3");
    let previousUserId: string;
    let previousCursor: SyncCursor;

    beforeEach(async () => {
      previousUserId = await resolveUserId(env.DB, "previous", now);
      await save(device.userId, { records: [record] });
      await save(previousUserId, { records: [createRecord("record-2")] });
      previousCursor = await readLatestCursor();
      await mergeUsers(previousUserId, device.userId);
    });

    test("今の利用者として受け入れ、進んだ目印によらず記録を初めから返すこと", async () => {
      const { userId, changes } = await device.sync({
        ownerUserId: previousUserId,
        records: [added],
        cursor: previousCursor,
      });

      expect(userId).toBe(device.userId);
      expect(changes.records).toEqual([record, added]);
    });
  });
});

describe("2人の利用者が記録と試行を保存してある場合", () => {
  let removed: Device;
  let remaining: Device;

  beforeEach(async () => {
    removed = await createDevice("player-1");
    remaining = await createDevice("player-2");
    for (const { userId } of [removed, remaining]) {
      await save(userId, {
        records: [createRecord("record-1")],
        attempts: [createAttempt(3, startedAt + 502)],
      });
    }
  });

  test("1人を消すと、その人の記録と試行だけが消えること", async () => {
    await env.DB.prepare("DELETE FROM users WHERE id = ?1")
      .bind(removed.userId)
      .run();
    const saved = await countSaved();
    const { changes } = await remaining.sync();

    expect(saved).toEqual({ records: 1, attempts: 1 });
    expect(changes.records).toHaveLength(1);
  });
});
