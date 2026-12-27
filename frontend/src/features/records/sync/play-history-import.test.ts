import type { PlayAttempt } from "@pa-zzle/shared/records/play-attempt";
import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import {
  importPlayAttempt,
  readPlayAttempts,
} from "@/features/records/play-attempt-storage";
import {
  appendPlayRecord,
  importPlayRecord,
  readPlayRecords,
} from "@/features/records/storage";
import {
  importPlayHistory,
  publishImportedPlayHistory,
} from "@/features/records/sync/play-history-import";
import type { BrowserStorage } from "@/lib/browser-storage";
import { createMemoryStorage } from "@/testing/browser-storage";

const LISTED_RECORDS_KEY = "pa-zzle.play-records.v1";

function createRecord(id: string, startedAt: number): PlayRecord {
  return {
    id,
    gameId: "test-game",
    startedAt,
    completedAt: startedAt + 500,
    payloadVersion: 1,
    payload: {},
  };
}

function createAttempt(startedAt: number, updatedAt: number): PlayAttempt {
  return {
    gameId: "test-game",
    startedAt,
    start: { difficulty: "1", problemIdentity: { seed: "a" } },
    abandonment: { abandonedAt: startedAt + 1, progress: {} },
    updatedAt,
  };
}

function createLimitedStorage(maxLength: number): BrowserStorage {
  const storage = createMemoryStorage();
  function measure(): number {
    return Array.from({ length: storage.length }, (_, index) => {
      const key = storage.key(index) ?? "";
      return key.length + (storage.getItem(key)?.length ?? 0);
    }).reduce((total, length) => total + length, 0);
  }
  return {
    get length() {
      return storage.length;
    },
    key: storage.key,
    getItem: storage.getItem,
    removeItem: storage.removeItem,
    setItem(key, value) {
      const previous = storage.getItem(key)?.length ?? 0;
      if (measure() - previous + key.length + value.length > maxLength) {
        throw new DOMException("full", "QuotaExceededError");
      }
      storage.setItem(key, value);
    },
  };
}

describe("importPlayHistory", () => {
  describe("一部を保存してある場合", () => {
    const listed = createRecord("listed", 1_000);
    const separate = createRecord("separate", 2_000);
    const fresh = createRecord("fresh", 3_000);
    let storage: BrowserStorage;

    beforeEach(() => {
      storage = createMemoryStorage({
        [LISTED_RECORDS_KEY]: JSON.stringify([listed]),
      });
      appendPlayRecord(separate, storage);
    });

    describe("無い記録も届いた場合", () => {
      const records = [listed, separate, fresh];

      test("無い記録だけを足すこと", () => {
        const imported = importPlayHistory({ records, attempts: [] }, storage);
        const saved = readPlayRecords(storage);

        expect(imported).toEqual({ isComplete: true, hasChanged: true });
        expect(saved).toEqual(records);
      });
    });

    describe("保存済みの記録だけが届いた場合", () => {
      const records = [listed, separate];

      test("変わっていないものとすること", () => {
        const imported = importPlayHistory({ records, attempts: [] }, storage);

        expect(imported).toEqual({ isComplete: true, hasChanged: false });
      });
    });
  });

  describe("同じ試行を保存してある場合", () => {
    let storage: BrowserStorage;

    beforeEach(() => {
      storage = createMemoryStorage();
      importPlayAttempt(createAttempt(1_000, 2_000), storage);
    });

    test.each([
      ["古い状態では置き換えない", 1_999, 2_000],
      ["新しい状態で置き換える", 2_001, 2_001],
    ])("%sこと", (_, updatedAt, expected) => {
      importPlayHistory(
        { records: [], attempts: [createAttempt(1_000, updatedAt)] },
        storage,
      );
      const saved = readPlayAttempts(storage);

      expect(saved.map((attempt) => attempt.updatedAt)).toEqual([expected]);
    });
  });

  describe("空きを残せない場合", () => {
    const existing = createRecord("existing", 1_000);
    let storage: BrowserStorage;

    beforeEach(() => {
      storage = createLimitedStorage(1_000);
      appendPlayRecord(existing, storage);
    });

    test("取り込まず、今ある記録と、この後に保存する空きを残すこと", () => {
      const imported = importPlayHistory(
        { records: [createRecord("other", 2_000)], attempts: [] },
        storage,
      );
      const saveStatus = appendPlayRecord(createRecord("next", 3_000), storage);
      const ids = readPlayRecords(storage).map(({ id }) => id);

      expect(imported).toEqual({ isComplete: false, hasChanged: false });
      expect(saveStatus).toBe("saved");
      expect(ids).toEqual(["existing", "next"]);
    });
  });
});

describe("試行の完了記録が後から届いた場合", () => {
  let storage: BrowserStorage;

  beforeEach(() => {
    storage = createMemoryStorage();
    importPlayAttempt(createAttempt(1_000, 2_000), storage);
    importPlayRecord(createRecord("cleared", 1_000), storage);
  });

  test("画面に見せるときに、その試行を除くこと", async () => {
    await publishImportedPlayHistory(storage);
    const attempts = readPlayAttempts(storage);

    expect(attempts).toEqual([]);
  });
});
