import type { PlayAttempt } from "@/features/records/play-attempt";
import type { PlayRecord } from "@/features/records/play-record";
import {
  checkSyncAttempt,
  checkSyncRecord,
  isSyncRequest,
  readSyncedPlayContext,
  SYNC_ITEM_MAX_BYTES,
} from "@/features/records/sync/sync-contract";

const now = Date.UTC(2026, 11, 1);
const oneDayMs = 24 * 60 * 60 * 1000;
const problemIdentity = {
  generatorVersion: "1",
  seed: "seed",
  conditions: { size: 9 },
};
const record: PlayRecord = {
  id: "nanpure:1:2:seed",
  gameId: "nanpure",
  startedAt: now - 2000,
  completedAt: now - 1000,
  payloadVersion: 2,
  payload: { difficulty: "3", problemIdentity, performance: { elapsedMs: 1 } },
};
const attempt: PlayAttempt = {
  gameId: "nanpure",
  startedAt: now - 2000,
  start: { difficulty: "3", problemIdentity },
  abandonment: { abandonedAt: now - 1000, progress: { filledCount: 3 } },
  updatedAt: now - 1000,
};

function nest(depth: number): unknown {
  return depth === 0 ? 0 : [nest(depth - 1)];
}

describe("isSyncRequest", () => {
  const request = {
    ownerUserId: "user-1",
    records: [record],
    attempts: [],
    cursor: { records: 0, attempts: 0 },
  };

  test.each([
    ["持ち主の決まった端末の送信", request],
    [
      "持ち主の決まっていない端末の空の送信",
      { ...request, ownerUserId: null, records: [] },
    ],
  ])("%sを受け入れること", (_name, value) => {
    const accepted = isSyncRequest(value);

    expect(accepted).toBe(true);
  });

  test.each([
    ["持ち主の決まっていない端末の記録", { ...request, ownerUserId: null }],
    ["持ち主の項目の無い送信", { ...request, ownerUserId: undefined }],
    ["配列でない記録", { ...request, records: {} }],
    ["配列でない試行", { ...request, attempts: null }],
    ["負の目印", { ...request, cursor: { records: -1, attempts: 0 } }],
    ["目印の無い送信", { ...request, cursor: undefined }],
    ["オブジェクトでない本文", []],
  ])("%sを拒むこと", (_name, value) => {
    const accepted = isSyncRequest(value);

    expect(accepted).toBe(false);
  });
});

describe("checkSyncRecord", () => {
  test.each([
    ["今の形の記録", record],
    [
      "3段階の時代の難易度の記録",
      { ...record, payload: { difficulty: "easy", problemIdentity } },
    ],
    ["知らないゲームの記録", { ...record, gameId: "future-game" }],
    ["知らない版の記録", { ...record, payloadVersion: 99 }],
    ["読めない状況の付いた記録", { ...record, context: "broken" }],
    ["時計が1日進んだ端末の記録", { ...record, completedAt: now + oneDayMs }],
  ])("%sを受け入れること", (_name, value) => {
    const check = checkSyncRecord(value, now);

    expect(check).toEqual({ item: value });
  });

  test.each([
    ["オブジェクトでない値", "record"],
    ["長すぎる id", { ...record, id: "a".repeat(1001) }],
    ["制御文字の入った id", { ...record, id: "a\u0000b" }],
    ["使えない字の入ったゲーム", { ...record, gameId: "Nanpure'" }],
    ["整数でない時刻", { ...record, startedAt: now - 2000.5 }],
    ["古すぎる時刻", { ...record, startedAt: 0 }],
    ["先すぎる時刻", { ...record, completedAt: now + oneDayMs + 1 }],
    ["開始より前の完了", { ...record, completedAt: now - 3000 }],
    ["大きすぎる版の番号", { ...record, payloadVersion: 1e300 }],
    ["難易度の無い中身", { ...record, payload: { problemIdentity } }],
    ["空の難易度", { ...record, payload: { difficulty: "", problemIdentity } }],
    ["問題の無い中身", { ...record, payload: { difficulty: "3" } }],
    [
      "深すぎる入れ子",
      {
        ...record,
        payload: { ...(record.payload as object), extra: nest(40) },
      },
    ],
  ])("%sを拒むこと", (_name, value) => {
    const check = checkSyncRecord(value, now);

    expect(check).toEqual({ rejection: "invalid" });
  });

  describe("字の数では収まり、バイト数では収まらない記録の場合", () => {
    const largeRecord = {
      ...record,
      extra: "問".repeat(SYNC_ITEM_MAX_BYTES / 3),
    };

    test("大きさを理由に拒むこと", () => {
      const check = checkSyncRecord(largeRecord, now);

      expect(check).toEqual({ rejection: "too-large" });
    });
  });
});

describe("checkSyncAttempt", () => {
  test.each([
    ["離脱した試行", attempt],
    ["始めたままの試行", { ...attempt, abandonment: null }],
    ["最後に変わった時刻の無い古い試行", { ...attempt, updatedAt: undefined }],
  ])("%sを受け入れること", (_name, value) => {
    const check = checkSyncAttempt(value, now);

    expect(check).toEqual({ item: value });
  });

  test.each([
    ["使えない字の入ったゲーム", { ...attempt, gameId: "a b" }],
    ["空の難易度", { ...attempt, start: { ...attempt.start, difficulty: "" } }],
    ["先すぎる更新", { ...attempt, updatedAt: now + oneDayMs + 1 }],
    [
      "整数でない離脱の時刻",
      { ...attempt, abandonment: { abandonedAt: now - 0.5, progress: {} } },
    ],
    [
      "負の進み具合",
      {
        ...attempt,
        abandonment: { abandonedAt: now, progress: { filledCount: -1 } },
      },
    ],
  ])("%sを拒むこと", (_name, value) => {
    const check = checkSyncAttempt(value, now);

    expect(check).toEqual({ rejection: "invalid" });
  });
});

describe("readSyncedPlayContext", () => {
  const readable = {
    clientId: "client",
    appRevision: "abc123",
    awayMs: 0,
    howToPlayMs: 1500,
  };
  const unreadable = {
    clientId: null,
    appRevision: null,
    awayMs: null,
    howToPlayMs: null,
  };

  test.each([
    ["すべて読める状況は、そのままに", readable, readable],
    [
      "一部だけ読めない状況は、読めない値だけを null に",
      { ...readable, appRevision: 1, awayMs: -1 },
      { ...readable, appRevision: null, awayMs: null },
    ],
    [
      "どれも読めない状況は、すべて null に",
      { clientId: "", appRevision: 1, awayMs: -1, howToPlayMs: 0.5 },
      unreadable,
    ],
    ["状況の無い記録は、すべて null に", undefined, unreadable],
  ])("%sすること", (_name, context, expected) => {
    const read = readSyncedPlayContext(context);

    expect(read).toEqual(expected);
  });
});
