import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import type { SyncRequest } from "@pa-zzle/shared/records/sync-contract";
import { announcePlayEnded } from "@/features/records/play-ended";
import { appendPlayRecord } from "@/features/records/storage";
import {
  subscribePlayHistoryImport,
  subscribePublishedPlayHistory,
} from "@/features/records/sync/play-history-import";
import { startRecordSync } from "@/features/records/sync/record-sync";
import {
  RECORD_SYNC_STATE_KEY,
  type RecordSyncState,
  saveRecordSyncState,
} from "@/features/records/sync/record-sync-state";
import {
  getRecordSyncProblem,
  isWaitingForPlayHistory,
  _private as syncStatus,
} from "@/features/records/sync/record-sync-status";

const now = Date.UTC(2026, 11, 1);
const state: RecordSyncState = {
  ownerUserId: "user-1",
  epoch: "1",
  cursor: { records: 0, attempts: 0 },
  isCaughtUp: true,
  fullySentAt: now,
  fullSendProgress: null,
};
const record: PlayRecord = {
  id: "record-1",
  gameId: "test-game",
  startedAt: now - 1_000,
  completedAt: now,
  payloadVersion: 1,
  payload: {},
};

function respondNothingNew(): Response {
  return Response.json({
    userId: "user-1",
    epoch: "1",
    rejected: [],
    changes: {
      records: [],
      attempts: [],
      cursor: { records: 0, attempts: 0 },
      hasMore: false,
    },
  });
}

function setVisibility(visibility: DocumentVisibilityState) {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue(visibility);
  document.dispatchEvent(new Event("visibilitychange"));
}

describe("startRecordSync", () => {
  const fetchStub = vi.fn<typeof fetch>();
  let stop: () => void;

  function listSentRecordCounts(): number[] {
    return fetchStub.mock.calls.map(
      ([, init]) =>
        (JSON.parse(String(init?.body)) as SyncRequest).records.length,
    );
  }

  async function triggerSync() {
    window.dispatchEvent(new Event("online"));
    await vi.advanceTimersByTimeAsync(0);
  }

  beforeEach(async () => {
    vi.useFakeTimers({
      toFake: ["setTimeout", "clearTimeout", "Date", "performance"],
      now,
    });
    vi.stubGlobal("fetch", fetchStub);
    fetchStub.mockImplementation(async () => respondNothingNew());
    saveRecordSyncState(state, window.localStorage);
    stop = startRecordSync();
    await vi.advanceTimersByTimeAsync(0);
    fetchStub.mockClear();
  });

  afterEach(() => {
    stop();
    syncStatus.reset();
    window.localStorage.clear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    fetchStub.mockReset();
    vi.useRealTimers();
  });

  describe("2秒の間に続けて遊び終えた場合", () => {
    beforeEach(async () => {
      appendPlayRecord(record);
      announcePlayEnded();
      await vi.advanceTimersByTimeAsync(2_000);
      appendPlayRecord({ ...record, id: "record-2" });
      announcePlayEnded();
    });

    test("後に遊び終えてから3秒で、まとめて送ること", async () => {
      await vi.advanceTimersByTimeAsync(2_999);
      const countsBeforeWait = listSentRecordCounts();
      await vi.advanceTimersByTimeAsync(1);
      const counts = listSentRecordCounts();

      expect(countsBeforeWait).toEqual([]);
      expect(counts).toEqual([0, 2]);
    });
  });

  describe("未送信の記録がある場合", () => {
    beforeEach(() => {
      appendPlayRecord(record);
    });

    test("画面が隠れると、閉じても届くように送ること", () => {
      setVisibility("hidden");
      const counts = listSentRecordCounts();
      const init = fetchStub.mock.calls[0]?.[1];

      expect(counts).toEqual([1]);
      expect(init?.keepalive).toBe(true);
    });
  });

  describe("未送信の記録が、閉じても届く大きさを超える場合", () => {
    beforeEach(() => {
      for (let index = 0; index < 10; index += 1) {
        appendPlayRecord({
          ...record,
          id: `record-${index}`,
          payload: { note: "x".repeat(10_000) },
        });
      }
    });

    test("画面が隠れると、60KB に収まる分だけを送ること", () => {
      setVisibility("hidden");
      const counts = listSentRecordCounts();
      const body = String(fetchStub.mock.calls[0]?.[1]?.body);

      expect(counts).toEqual([5]);
      expect(body.length).toBeLessThanOrEqual(60 * 1024);
    });
  });

  describe("ほかのタブが続きを取り込んでいる場合", () => {
    const incomplete = { ...state, isCaughtUp: false };
    const onImported = vi.fn();
    const onPublished = vi.fn();
    let unsubscribes: (() => void)[];

    function receiveOtherTabState(
      before: RecordSyncState,
      after: RecordSyncState,
    ) {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: RECORD_SYNC_STATE_KEY,
          oldValue: JSON.stringify(before),
          newValue: JSON.stringify(after),
        }),
      );
    }

    function receiveOtherTabPage(before: number, after: number) {
      receiveOtherTabState(
        { ...incomplete, cursor: { records: before, attempts: 0 } },
        { ...incomplete, cursor: { records: after, attempts: 0 } },
      );
    }

    async function listCallCountsAfterPublish(): Promise<number[]> {
      await vi.advanceTimersByTimeAsync(500);
      await vi.waitFor(() => {
        if (onPublished.mock.calls.length === 0) throw new Error("not yet");
      });
      return [onImported, onPublished].map(({ mock }) => mock.calls.length);
    }

    beforeEach(() => {
      onImported.mockClear();
      onPublished.mockClear();
      unsubscribes = [
        subscribePlayHistoryImport(onImported),
        subscribePublishedPlayHistory(onPublished),
      ];
      saveRecordSyncState(incomplete, window.localStorage);
    });

    afterEach(() => {
      for (const unsubscribe of unsubscribes) {
        unsubscribe();
      }
    });

    test("続けて届いた分を、まとめて画面に見せること", async () => {
      receiveOtherTabPage(0, 5);
      receiveOtherTabPage(5, 10);
      const callCounts = await listCallCountsAfterPublish();

      expect(callCounts).toEqual([2, 1]);
    });

    describe("そのタブが、目印を進めずに取り込みを途中でやめた場合", () => {
      test("保存できた分を画面に見せること", async () => {
        receiveOtherTabState(incomplete, { ...incomplete, isCaughtUp: true });
        const callCounts = await listCallCountsAfterPublish();

        expect(callCounts).toEqual([1, 1]);
      });
    });

    test("残りを待つこと", () => {
      const isWaitingBefore = isWaitingForPlayHistory();
      receiveOtherTabPage(0, 5);
      const isWaitingAfter = isWaitingForPlayHistory();

      expect(isWaitingBefore).toBe(false);
      expect(isWaitingAfter).toBe(true);
    });
  });

  describe("サーバーに届かない場合", () => {
    beforeEach(() => {
      fetchStub.mockRejectedValue(new TypeError("Failed to fetch"));
    });

    test("30秒、2分、10分と間を空けて試すこと", async () => {
      await triggerSync();
      const counts = [fetchStub.mock.calls.length];
      for (const wait of [30_000, 2 * 60_000, 10 * 60_000, 10 * 60_000]) {
        await vi.advanceTimersByTimeAsync(wait - 1);
        counts.push(fetchStub.mock.calls.length);
        await vi.advanceTimersByTimeAsync(1);
        counts.push(fetchStub.mock.calls.length);
      }

      expect(counts).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5]);
    });

    test("画面には知らせないこと", async () => {
      await triggerSync();
      const problem = getRecordSyncProblem();

      expect(problem).toBeNull();
    });
  });

  describe("返事が遅い場合", () => {
    let getReplyWaitMs: (request: SyncRequest) => number;
    let repliedRecordCounts: number[];

    beforeEach(() => {
      repliedRecordCounts = [];
      fetchStub.mockImplementation(
        (_url, init) =>
          new Promise((resolve, reject) => {
            const request = JSON.parse(String(init?.body)) as SyncRequest;
            const replyTimer = setTimeout(() => {
              repliedRecordCounts.push(request.records.length);
              resolve(respondNothingNew());
            }, getReplyWaitMs(request));
            init?.signal?.addEventListener("abort", () => {
              clearTimeout(replyTimer);
              reject(init.signal?.reason);
            });
          }),
      );
    });

    describe("止まっていた送受信が、送り直せば届く場合", () => {
      beforeEach(async () => {
        getReplyWaitMs = () => 60 * 60_000;
        await triggerSync();
        await vi.advanceTimersByTimeAsync(10_000);
        getReplyWaitMs = () => 0;
      });

      test.each([
        {
          name: "通信が戻る",
          recover: () => window.dispatchEvent(new Event("online")),
        },
        { name: "画面が見える", recover: () => setVisibility("visible") },
      ])("$name と、すぐに送り直すこと", async ({ recover }) => {
        recover();
        await vi.advanceTimersByTimeAsync(0);

        expect(repliedRecordCounts.length).toBeGreaterThan(0);
      });
    });

    describe("記録を載せた送受信だけに30秒かかる場合", () => {
      beforeEach(async () => {
        getReplyWaitMs = ({ records }) => (records.length > 0 ? 30_000 : 0);
        appendPlayRecord(record);
        await triggerSync();
      });

      test("5秒ごとに画面が見え直しても、記録が届くこと", async () => {
        for (let count = 0; count < 13; count += 1) {
          setVisibility("visible");
          await vi.advanceTimersByTimeAsync(5_000);
        }

        expect(repliedRecordCounts).toContain(1);
      });
    });
  });

  describe.each([
    [401, "login-required"],
    [409, "owner-mismatch"],
  ])("サーバーが %i を返す場合", (status, expectedProblem) => {
    beforeEach(() => {
      fetchStub.mockImplementation(async () => new Response("{}", { status }));
      appendPlayRecord(record);
    });

    test("理由を残し、時間を置いただけでは送らないこと", async () => {
      await triggerSync();
      const problem = getRecordSyncProblem();
      await vi.advanceTimersByTimeAsync(60 * 60_000);
      const counts = listSentRecordCounts();

      expect(problem).toBe(expectedProblem);
      expect(counts).toEqual([0]);
    });

    test("画面が隠れても記録を送らないこと", async () => {
      await triggerSync();
      setVisibility("hidden");
      const counts = listSentRecordCounts();

      expect(counts).toEqual([0]);
    });

    describe("次のきっかけまでにログインが元に戻る場合", () => {
      beforeEach(() => {
        fetchStub
          .mockImplementation(async () => respondNothingNew())
          .mockImplementationOnce(async () => new Response("{}", { status }));
      });

      test("次のきっかけで送って理由を消すこと", async () => {
        await triggerSync();
        const problemBefore = getRecordSyncProblem();
        await triggerSync();
        const problemAfter = getRecordSyncProblem();
        const counts = listSentRecordCounts();

        expect(problemBefore).toBe(expectedProblem);
        expect(problemAfter).toBeNull();
        expect(counts).toEqual([0, 0, 1]);
      });
    });
  });

  describe("サーバーが 400 を返す場合", () => {
    beforeEach(() => {
      fetchStub.mockImplementation(
        async () => new Response("{}", { status: 400 }),
      );
    });

    test("次のきっかけでは送らないこと", async () => {
      await triggerSync();
      await triggerSync();
      const counts = listSentRecordCounts();

      expect(counts).toEqual([0]);
    });
  });

  describe("タブの間のロックを使えるブラウザの場合", () => {
    type Task = () => Promise<unknown>;
    const requestLock =
      vi.fn<
        (name: string, options: LockOptions, task: Task) => Promise<unknown>
      >();

    beforeEach(() => {
      Object.defineProperty(navigator, "locks", {
        configurable: true,
        value: { request: requestLock },
      });
    });

    afterEach(() => {
      Reflect.deleteProperty(navigator, "locks");
      requestLock.mockReset();
    });

    describe("ロックを待っても得られなかった場合", () => {
      beforeEach(() => {
        requestLock.mockRejectedValue(
          new DOMException("timed out", "AbortError"),
        );
      });

      test("ロック無しで1回送ること", async () => {
        await triggerSync();
        const counts = listSentRecordCounts();

        expect(counts).toEqual([0]);
      });
    });

    describe("送り始めた後にロックが失敗した場合", () => {
      beforeEach(() => {
        requestLock.mockImplementation(async (_name, _options, task) => {
          await task();
          throw new DOMException("stolen", "AbortError");
        });
      });

      test("すぐには送り直さないこと", async () => {
        await triggerSync();
        const counts = listSentRecordCounts();

        expect(counts).toEqual([0]);
      });
    });
  });
});
