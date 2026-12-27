import type { PlayAttempt } from "@pa-zzle/shared/records/play-attempt";
import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import type {
  SyncRejection,
  SyncRequest,
} from "@pa-zzle/shared/records/sync-contract";
import {
  importPlayAttempt,
  readPlayAttempts,
  startPlayAttempt,
} from "@/features/records/play-attempt-storage";
import {
  appendPlayRecord,
  importPlayRecord,
  readPlayRecords,
} from "@/features/records/storage";
import {
  subscribePlayHistoryImport,
  subscribePublishedPlayHistory,
} from "@/features/records/sync/play-history-import";
import { runRecordSync } from "@/features/records/sync/record-sync-run";
import {
  RECORD_SYNC_STATE_KEY,
  type RecordSyncState,
  readRecordSyncState,
  requestFullSend,
  saveRecordSyncState,
} from "@/features/records/sync/record-sync-state";
import {
  isWaitingForPlayHistory,
  _private as syncStatus,
} from "@/features/records/sync/record-sync-status";
import type { SyncReply } from "@/features/records/sync/sync-transport";
import { listUnsentKeys } from "@/features/records/sync/unsent-marks";
import type { BrowserStorage } from "@/lib/browser-storage";
import {
  createMemoryStorage,
  createTwoTabStorages,
} from "@/testing/browser-storage";

const now = Date.UTC(2026, 11, 1);
const DAY_MS = 24 * 60 * 60 * 1000;

function createRecord(id: string, note = ""): PlayRecord {
  return {
    id,
    gameId: "test-game",
    startedAt: now - 1_000,
    completedAt: now,
    payloadVersion: 1,
    payload: { note },
  };
}

function createAttempt(startedAt: number): PlayAttempt {
  return {
    gameId: "test-game",
    startedAt,
    start: { difficulty: "1", problemIdentity: { seed: "a" } },
    abandonment: null,
  };
}

function listNumberedRecords(count: number): PlayRecord[] {
  return Array.from({ length: count }, (_, index) =>
    createRecord(`record-${String(index).padStart(3, "0")}`),
  );
}

/** 手元のサーバー。履歴と試行を `pageSize` 件ずつ返す。 */
function createServer(pageSize = 200) {
  const userId = "user-1";
  const saved = { records: [] as PlayRecord[], attempts: [] as PlayAttempt[] };
  const requests: SyncRequest[] = [];

  function save<Item extends { startedAt: number }>(
    kind: SyncRejection["kind"],
    sent: readonly Item[],
    kept: Item[],
    toKey: (item: Item) => string,
  ): SyncRejection[] {
    const rejected: SyncRejection[] = [];
    for (const [index, item] of sent.entries()) {
      if (server.rejectedKeys.includes(toKey(item))) {
        rejected.push({ kind, index, reason: "invalid" });
      } else if (!kept.some((other) => toKey(other) === toKey(item))) {
        kept.push(item);
      }
    }
    return rejected;
  }

  const server = {
    saved,
    requests,
    epoch: "1",
    rejectedKeys: [] as string[],
    /** まとめられた前の利用者。 */
    mergedUserId: null as string | null,
    failNext: [] as SyncReply["kind"][],
    onRequest: (_count: number) => {},
    async post(request: SyncRequest): Promise<SyncReply> {
      requests.push(request);
      server.onRequest(requests.length);
      const failure = server.failNext.shift();
      if (failure && failure !== "received") {
        return { kind: failure };
      }
      const { ownerUserId } = request;
      const isMerged =
        ownerUserId !== null && ownerUserId === server.mergedUserId;
      if (ownerUserId !== null && ownerUserId !== userId && !isMerged) {
        return { kind: "owner-mismatch" };
      }
      const rejected = [
        ...save(
          "record",
          request.records as PlayRecord[],
          saved.records,
          ({ id }) => id,
        ),
        ...save(
          "attempt",
          request.attempts as PlayAttempt[],
          saved.attempts,
          ({ startedAt }) => String(startedAt),
        ),
      ];
      const from = isMerged ? { records: 0, attempts: 0 } : request.cursor;
      const cursor = {
        records: Math.min(from.records + pageSize, saved.records.length),
        attempts: Math.min(from.attempts + pageSize, saved.attempts.length),
      };
      return {
        kind: "received",
        response: {
          userId,
          epoch: server.epoch,
          rejected,
          changes: {
            records: saved.records.slice(from.records, cursor.records),
            attempts: saved.attempts.slice(from.attempts, cursor.attempts),
            cursor,
            hasMore:
              cursor.records < saved.records.length ||
              cursor.attempts < saved.attempts.length,
          },
        },
      };
    },
  };
  return server;
}

type TestServer = ReturnType<typeof createServer>;

function listSentRecordCounts({ requests }: TestServer): number[] {
  return requests.map(({ records }) => records.length);
}

function createSyncedState(
  changes: Partial<RecordSyncState> = {},
): RecordSyncState {
  return {
    ownerUserId: "user-1",
    epoch: "1",
    cursor: { records: 0, attempts: 0 },
    isCaughtUp: true,
    fullySentAt: now,
    fullSendProgress: null,
    ...changes,
  };
}

function listSavedIds(storage: BrowserStorage): string[] {
  return readPlayRecords(storage)
    .map(({ id }) => id)
    .sort();
}

describe("runRecordSync", () => {
  let storage: BrowserStorage;
  let server: TestServer;

  beforeEach(() => {
    vi.spyOn(Date, "now").mockReturnValue(now);
    storage = createMemoryStorage();
    server = createServer();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("前からの記録があり、まだ持ち主の決まっていない端末の場合", () => {
    beforeEach(() => {
      storage = createMemoryStorage({
        "pa-zzle.play-records.v1": JSON.stringify(listNumberedRecords(60)),
      });
      appendPlayRecord(createRecord("separate"), storage);
    });

    test("持ち主を書き留めてから、すべてを50件ずつ送ること", async () => {
      const outcome = await runRecordSync(storage, server.post);
      const sent = server.requests.map(({ ownerUserId, records }) => [
        ownerUserId,
        records.length,
      ]);
      const unsentKeys = listUnsentKeys("record", storage);
      const state = readRecordSyncState(storage);

      expect(outcome).toBe("synced");
      expect(sent).toEqual([
        [null, 0],
        ["user-1", 50],
        ["user-1", 11],
      ]);
      expect(unsentKeys).toEqual([]);
      expect(state).toMatchObject({
        ownerUserId: "user-1",
        fullySentAt: now,
        fullSendProgress: null,
      });
    });

    describe("サーバーが多すぎると断る場合", () => {
      beforeEach(() => {
        server.failNext = ["received", "too-large"];
      });

      test("件数を半分にして送ること", async () => {
        await runRecordSync(storage, server.post);
        const counts = listSentRecordCounts(server);

        expect(counts).toEqual([0, 50, 25, 25, 11]);
      });
    });
  });

  describe("記録と試行の印がある場合", () => {
    beforeEach(() => {
      saveRecordSyncState(createSyncedState(), storage);
      appendPlayRecord(createRecord("first"), storage);
      startPlayAttempt(createAttempt(1_000), storage);
    });

    test("両方を送り、印を消すこと", async () => {
      await runRecordSync(storage, server.post);
      const { records, attempts } = server.saved;
      const unsentKeys = [
        listUnsentKeys("record", storage),
        listUnsentKeys("attempt", storage),
      ];

      expect(records.map(({ id }) => id)).toEqual(["first"]);
      expect(attempts.map(({ startedAt }) => startedAt)).toEqual([1_000]);
      expect(unsentKeys).toEqual([[], []]);
    });

    describe("試行だけが断られる場合", () => {
      beforeEach(() => {
        server.rejectedKeys = ["1000"];
      });

      test("同じ位置の記録は送り終えたものとし、試行を送る対象から外すこと", async () => {
        await runRecordSync(storage, server.post);
        const storedKeys = Array.from(
          { length: storage.length },
          (_, index) => storage.key(index) ?? "",
        );
        const markKeys = storedKeys.filter((key) => key.includes("unsent"));
        const unsentAttempts = listUnsentKeys("attempt", storage);

        expect(markKeys).toHaveLength(1);
        expect(markKeys[0]).toContain("attempt:");
        expect(unsentAttempts).toEqual([]);
      });
    });
  });

  describe("一部の記録が預かれない場合", () => {
    beforeEach(() => {
      saveRecordSyncState(createSyncedState(), storage);
      appendPlayRecord(createRecord("good"), storage);
      appendPlayRecord(createRecord("bad"), storage);
      appendPlayRecord(createRecord("huge", "x".repeat(20_000)), storage);
      server.rejectedKeys = ["bad"];
    });

    test("ほかを送り、預かれない記録は端末に残して送る対象から外すこと", async () => {
      await runRecordSync(storage, server.post);
      const sentIds = server.saved.records.map(({ id }) => id);
      const keptIds = listSavedIds(storage);
      const unsentKeys = listUnsentKeys("record", storage);

      expect(sentIds).toEqual(["good"]);
      expect(keptIds).toEqual(["bad", "good", "huge"]);
      expect(unsentKeys).toEqual([]);
    });
  });

  describe("印の無い記録がある場合", () => {
    beforeEach(() => {
      importPlayRecord(createRecord("unmarked"), storage);
      importPlayAttempt(createAttempt(1_000), storage);
    });

    describe.each([
      ["30日前", now - 30 * DAY_MS, true],
      ["30日より1ミリ秒後", now - 30 * DAY_MS + 1, false],
      ["今より先", now + 1, true],
    ])("最後の全件の送り直しが%sの場合", (_, fullySentAt, isDue) => {
      beforeEach(() => {
        saveRecordSyncState(createSyncedState({ fullySentAt }), storage);
      });

      test(isDue ? "すべて送り直すこと" : "送り直さないこと", async () => {
        await runRecordSync(storage, server.post);
        const { records, attempts } = server.saved;
        const state = readRecordSyncState(storage);

        expect([records.length, attempts.length]).toEqual(
          isDue ? [1, 1] : [0, 0],
        );
        expect(state?.fullySentAt).toBe(isDue ? now : fullySentAt);
      });
    });
  });

  describe("全件の送り直しが途中で切れている場合", () => {
    beforeEach(() => {
      for (const record of listNumberedRecords(60)) {
        importPlayRecord(record, storage);
      }
      saveRecordSyncState(
        createSyncedState({
          fullySentAt: 1,
          fullSendProgress: { record: "record-049", attempt: "" },
        }),
        storage,
      );
      appendPlayRecord(createRecord("a-later-play"), storage);
    });

    test("送り終えたところの後と、その間に遊んだ分を送ること", async () => {
      await runRecordSync(storage, server.post);
      const counts = listSentRecordCounts(server);

      expect(counts).toEqual([0, 10, 1]);
    });
  });

  describe("全件を送り直している間に、初めからの送り直しを頼まれた場合", () => {
    let otherTab: BrowserStorage;

    beforeEach(() => {
      const shared = createTwoTabStorages();
      [storage, otherTab] = shared.tabs;
      for (const record of listNumberedRecords(160)) {
        importPlayRecord(record, storage);
      }
      saveRecordSyncState(createSyncedState({ fullySentAt: 0 }), storage);
      server.onRequest = (count) => {
        shared.deliver();
        if (count === 3) {
          requestFullSend(otherTab);
          shared.deliver();
        }
      };
    });

    test("送り終えたことにしないこと", async () => {
      await runRecordSync(storage, server.post);
      const state = readRecordSyncState(storage);

      expect(state).toMatchObject({ fullySentAt: 0, fullSendProgress: null });
    });

    describe("頼まれた後の送信が届かない場合", () => {
      beforeEach(() => {
        server.failNext = ["received", "received", "received", "unreachable"];
      });

      test("次は初めから送ること", async () => {
        const outcome = await runRecordSync(storage, server.post);
        const countBeforeResend = server.requests.length;
        await runRecordSync(storage, server.post);
        const resentCounts =
          listSentRecordCounts(server).slice(countBeforeResend);

        expect(outcome).toBe("unreachable");
        expect(resentCounts).toEqual([0, 50, 50, 50, 10]);
      });
    });
  });

  describe("送り直しの続きを始める前に、取り込んだ分を画面に見せる場合", () => {
    let unsubscribe: () => void;

    beforeEach(() => {
      for (const record of listNumberedRecords(60)) {
        importPlayRecord(record, storage);
      }
      saveRecordSyncState(
        createSyncedState({
          fullySentAt: 1,
          fullSendProgress: { record: "record-049", attempt: "" },
        }),
        storage,
      );
      server.saved.records.push(createRecord("other-device"));
    });

    afterEach(() => {
      unsubscribe();
    });

    describe("その間に、初めからの送り直しを頼まれた場合", () => {
      beforeEach(() => {
        unsubscribe = subscribePublishedPlayHistory(() => {
          requestFullSend(storage);
        });
      });

      test("初めからすべて送ること", async () => {
        await runRecordSync(storage, server.post);
        const counts = listSentRecordCounts(server);

        expect(counts).toEqual([0, 50, 11]);
      });
    });

    describe("その間に、ブラウザのデータが消された場合", () => {
      beforeEach(() => {
        unsubscribe = subscribePublishedPlayHistory(() => {
          storage.removeItem(RECORD_SYNC_STATE_KEY);
        });
      });

      test("消された状態を書き戻さずに終えること", async () => {
        const outcome = await runRecordSync(storage, server.post);
        const state = readRecordSyncState(storage);

        expect(outcome).toBe("unreachable");
        expect(state).toBeNull();
      });
    });
  });

  describe("サーバーに、1回で返りきらない履歴がある場合", () => {
    beforeEach(() => {
      server = createServer(2);
      server.saved.records.push(...listNumberedRecords(5));
      server.saved.attempts.push(createAttempt(1_000));
    });

    test("すべて取り込み、揃ったことを書き留めること", async () => {
      await runRecordSync(storage, server.post);
      const records = readPlayRecords(storage);
      const attempts = readPlayAttempts(storage);
      const state = readRecordSyncState(storage);

      expect(records).toHaveLength(5);
      expect(attempts).toHaveLength(1);
      expect(state?.isCaughtUp).toBe(true);
    });

    describe("取り込みに追従する画面がある場合", () => {
      const savedCounts: Record<"imported" | "published", number[]> = {
        imported: [],
        published: [],
      };
      let unsubscribes: (() => void)[];

      beforeEach(() => {
        savedCounts.imported.length = 0;
        savedCounts.published.length = 0;
        unsubscribes = [
          subscribePlayHistoryImport(() => {
            savedCounts.imported.push(readPlayRecords(storage).length);
          }),
          subscribePublishedPlayHistory(() => {
            savedCounts.published.push(readPlayRecords(storage).length);
          }),
        ];
      });

      afterEach(() => {
        for (const unsubscribe of unsubscribes) {
          unsubscribe();
        }
      });

      test("保存するたびに知らせ、読み直しは取り込み終えてから1回だけにすること", async () => {
        await runRecordSync(storage, server.post);
        const { imported, published } = savedCounts;

        expect(imported).toEqual([2, 4, 5]);
        expect(published).toEqual([5]);
      });
    });

    describe("途中で通信が切れる場合", () => {
      beforeEach(() => {
        server.failNext = ["received", "unreachable"];
      });

      test("届いた分を残し、まだ揃っていないことを書き留めること", async () => {
        await runRecordSync(storage, server.post);
        const records = readPlayRecords(storage);
        const state = readRecordSyncState(storage);

        expect(records).toHaveLength(2);
        expect(state?.isCaughtUp).toBe(false);
      });

      describe("取り込みに追従する画面がある場合", () => {
        const publishedCounts: number[] = [];
        let unsubscribe: () => void;

        beforeEach(() => {
          publishedCounts.length = 0;
          unsubscribe = subscribePublishedPlayHistory(({ records }) => {
            publishedCounts.push(records.length);
          });
        });

        afterEach(() => {
          unsubscribe();
        });

        test("届いた分を1回だけ読み直させること", async () => {
          await runRecordSync(storage, server.post);
          const counts = [...publishedCounts];

          expect(counts).toEqual([2]);
        });
      });
    });
  });

  describe("前の取り込みが途中で切れている端末の場合", () => {
    const waitingAtRequests: boolean[] = [];

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      waitingAtRequests.length = 0;
      storage = window.localStorage;
      saveRecordSyncState(createSyncedState({ isCaughtUp: false }), storage);
      server = createServer(2);
      server.saved.records.push(...listNumberedRecords(5));
      server.onRequest = () => {
        vi.advanceTimersByTime(syncStatus.HISTORY_WAIT_MS - 1);
        waitingAtRequests.push(isWaitingForPlayHistory());
      };
    });

    afterEach(() => {
      syncStatus.reset();
      window.localStorage.clear();
      vi.useRealTimers();
    });

    test("続きが届く間は待ち、届き終えたら待たないこと", async () => {
      await runRecordSync(storage, server.post);
      const isWaiting = isWaitingForPlayHistory();

      expect(waitingAtRequests).toEqual([true, true, true]);
      expect(isWaiting).toBe(false);
    });

    describe.each([
      ["別の人のログインになった", "owner-mismatch"],
      ["この版の送り方を受け付けない", "incompatible"],
    ] as const)("サーバーに%sと断られた場合", (_, failure) => {
      beforeEach(() => {
        server.failNext = [failure];
      });

      test("残りは届かないので、今ある分で揃ったものとすること", async () => {
        await runRecordSync(storage, server.post);
        const state = readRecordSyncState(storage);

        expect(state).toEqual(createSyncedState());
      });
    });
  });

  describe("サーバーと一度も送受信できていない端末の場合", () => {
    const waitingAtRequests: boolean[] = [];

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      waitingAtRequests.length = 0;
      storage = window.localStorage;
      server.onRequest = () => {
        waitingAtRequests.push(isWaitingForPlayHistory());
      };
    });

    afterEach(() => {
      syncStatus.reset();
      window.localStorage.clear();
      vi.useRealTimers();
    });

    test("最初の返事を待ち、送受信を終えたら待たないこと", async () => {
      await runRecordSync(storage, server.post);
      const isWaiting = isWaitingForPlayHistory();

      expect(waitingAtRequests[0]).toBe(true);
      expect(isWaiting).toBe(false);
    });
  });

  describe("別の人のログインになった端末の場合", () => {
    beforeEach(() => {
      saveRecordSyncState(
        createSyncedState({ ownerUserId: "someone-else" }),
        storage,
      );
      appendPlayRecord(createRecord("unsent"), storage);
      server.saved.records.push(createRecord("others"));
    });

    test("記録を送らず、取り込まず、端末の記録を残すこと", async () => {
      const outcome = await runRecordSync(storage, server.post);
      const counts = listSentRecordCounts(server);
      const keptIds = listSavedIds(storage);
      const unsentKeys = listUnsentKeys("record", storage);

      expect(outcome).toBe("owner-mismatch");
      expect(counts).toEqual([0]);
      expect(keptIds).toEqual(["unsent"]);
      expect(unsentKeys).toEqual(["unsent"]);
    });
  });

  describe("DB が過去の時点に戻された場合", () => {
    beforeEach(() => {
      for (const record of listNumberedRecords(3)) {
        importPlayRecord(record, storage);
      }
      server.epoch = "2";
      server.saved.records.push(createRecord("other-device"));
      saveRecordSyncState(
        createSyncedState({ cursor: { records: 9, attempts: 9 } }),
        storage,
      );
    });

    test("端末の記録をすべて送り直し、初めから取り込み直すこと", async () => {
      await runRecordSync(storage, server.post);
      const records = readPlayRecords(storage);
      const state = readRecordSyncState(storage);

      expect(server.saved.records).toHaveLength(4);
      expect(records).toHaveLength(4);
      expect(state?.epoch).toBe("2");
    });

    describe("待っている間に、ほかのタブがそれを書き留めた場合", () => {
      beforeEach(() => {
        server.onRequest = () => {
          saveRecordSyncState(createSyncedState({ epoch: "2" }), storage);
        };
      });

      test("戻される前の目印の続きを書き留めないこと", async () => {
        const outcome = await runRecordSync(storage, server.post);
        const state = readRecordSyncState(storage);

        expect(outcome).toBe("unreachable");
        expect(state?.cursor).toEqual({ records: 0, attempts: 0 });
      });
    });
  });

  describe("持ち主が、ほかの利用者へまとめられた場合", () => {
    beforeEach(() => {
      server.mergedUserId = "previous";
      server.saved.records.push(createRecord("merged"));
      saveRecordSyncState(
        createSyncedState({
          ownerUserId: "previous",
          cursor: { records: 9, attempts: 9 },
        }),
        storage,
      );
    });

    test("端末の持ち主を書き換え、まとめた先の履歴を取り込むこと", async () => {
      await runRecordSync(storage, server.post);
      const state = readRecordSyncState(storage);
      const savedIds = listSavedIds(storage);

      expect(state?.ownerUserId).toBe("user-1");
      expect(savedIds).toEqual(["merged"]);
    });
  });

  describe("持ち主を書き留められない端末の場合", () => {
    let fullStorage: BrowserStorage;

    beforeEach(() => {
      appendPlayRecord(createRecord("mine"), storage);
      server.saved.records.push(createRecord("other-device"));
      fullStorage = {
        ...storage,
        length: storage.length,
        setItem() {
          throw new DOMException("full", "QuotaExceededError");
        },
      };
    });

    test("送らず、取り込まないこと", async () => {
      const outcome = await runRecordSync(fullStorage, server.post);
      const counts = listSentRecordCounts(server);
      const savedIds = listSavedIds(storage);

      expect(outcome).toBe("storage-full");
      expect(counts).toEqual([0]);
      expect(savedIds).toEqual(["mine"]);
    });
  });
});
