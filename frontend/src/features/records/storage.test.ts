import type { PlayRecord } from "@/features/records/play-record";
import { subscribePlayRecordSaveFailed } from "@/features/records/play-record-save-failed";
import {
  appendPlayRecord,
  findPlayRecord,
  readPlayRecords,
} from "@/features/records/storage";
import type { BrowserStorage as PlayRecordStorage } from "@/lib/browser-storage";
import {
  createMemoryStorage,
  createTwoTabStorages,
} from "@/testing/browser-storage";

const LISTED_RECORDS_KEY = "pa-zzle.play-records.v1";

function createRecord(id: string, completedAt = 2_000): PlayRecord {
  return {
    id,
    gameId: "test-game",
    startedAt: 1_000,
    completedAt,
    payloadVersion: 1,
    payload: { value: 1 },
  };
}

describe("findPlayRecord", () => {
  const records = [createRecord("record-1"), createRecord("record-2")];
  const storage = createMemoryStorage({
    [LISTED_RECORDS_KEY]: JSON.stringify(records),
  });

  test("記録 ID の記録を返すこと", () => {
    const record = findPlayRecord("record-2", storage);

    expect(record).toEqual(records[1]);
  });

  test("保存されていない記録 ID には null を返すこと", () => {
    const record = findPlayRecord("record-3", storage);

    expect(record).toBeNull();
  });
});

describe("readPlayRecords", () => {
  const first = createRecord("first", 2_000);
  const second = createRecord("second", 3_000);
  const third = createRecord("third", 4_000);
  const storage = createMemoryStorage({
    [LISTED_RECORDS_KEY]: JSON.stringify([first, third]),
    [`${LISTED_RECORDS_KEY}:second`]: JSON.stringify(second),
    [`${LISTED_RECORDS_KEY}:broken`]: "not-json",
  });

  test("並べた値と記録ごとの値を合わせ、完了した順に読み出すこと", () => {
    const records = readPlayRecords(storage);

    expect(records).toEqual([first, second, third]);
  });

  describe("並べた値が壊れている場合", () => {
    const brokenStorage = createMemoryStorage({
      [LISTED_RECORDS_KEY]: "not-json",
    });

    test("履歴として扱わないこと", () => {
      const records = readPlayRecords(brokenStorage);

      expect(records).toEqual([]);
    });
  });

  describe("保存領域へアクセスできない場合", () => {
    beforeEach(() => {
      vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
        throw new DOMException("denied", "SecurityError");
      });
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    test("履歴を無しとして返すこと", () => {
      const records = readPlayRecords();

      expect(records).toEqual([]);
    });
  });
});

describe("appendPlayRecord", () => {
  const existing = createRecord("existing-record");
  const record = createRecord("new-record");
  const listedValues = [
    ["正常な履歴", JSON.stringify([existing])],
    ["不正なJSON", "not-json"],
    ["空文字", ""],
    ["配列ではない値", "{}"],
    ["一部の記録が壊れた履歴", JSON.stringify([existing, { id: "broken" }])],
  ] as const;

  describe("保存した記録が無い場合", () => {
    let storage: PlayRecordStorage;

    beforeEach(() => {
      storage = createMemoryStorage();
    });

    test("保存したプレイ記録を読み出せること", () => {
      const saveStatus = appendPlayRecord(record, storage);
      const records = readPlayRecords(storage);

      expect(saveStatus).toBe("saved");
      expect(records).toEqual([record]);
    });
  });

  describe("同じ記録を保存している場合", () => {
    let storage: PlayRecordStorage;

    beforeEach(() => {
      storage = createMemoryStorage();
      appendPlayRecord(record, storage);
    });

    test("重複保存しないこと", () => {
      const saveStatus = appendPlayRecord(record, storage);
      const records = readPlayRecords(storage);

      expect(saveStatus).toBe("duplicate");
      expect(records).toEqual([record]);
    });
  });

  describe.each(listedValues)("並べた値が%sの場合", (_, listed) => {
    let storage: PlayRecordStorage;

    beforeEach(() => {
      storage = createMemoryStorage({ [LISTED_RECORDS_KEY]: listed });
    });

    test("並べた値を書き換えずに、新しい記録を保存すること", () => {
      const saveStatus = appendPlayRecord(record, storage);
      const persisted = storage.getItem(LISTED_RECORDS_KEY);
      const found = findPlayRecord(record.id, storage);

      expect(saveStatus).toBe("saved");
      expect(persisted).toBe(listed);
      expect(found).toEqual(record);
    });
  });

  describe("並べた値に同じ記録がある場合", () => {
    let storage: PlayRecordStorage;

    beforeEach(() => {
      storage = createMemoryStorage({
        [LISTED_RECORDS_KEY]: JSON.stringify([existing]),
      });
    });

    test("重複保存しないこと", () => {
      const saveStatus = appendPlayRecord(existing, storage);
      const records = readPlayRecords(storage);

      expect(saveStatus).toBe("duplicate");
      expect(records).toEqual([existing]);
    });
  });

  describe("同じ記録の値が壊れている場合", () => {
    const key = `${LISTED_RECORDS_KEY}:${record.id}`;
    let storage: PlayRecordStorage;

    beforeEach(() => {
      storage = createMemoryStorage({ [key]: "not-json" });
    });

    test("上書きせず、保存の失敗を返すこと", () => {
      const saveStatus = appendPlayRecord(record, storage);
      const persisted = storage.getItem(key);

      expect(saveStatus).toBe("failed");
      expect(persisted).toBe("not-json");
    });
  });

  describe("保存した履歴を読み出せない場合", () => {
    const setItem = vi.fn();
    let storage: PlayRecordStorage;

    beforeEach(() => {
      setItem.mockClear();
      storage = {
        ...createMemoryStorage(),
        getItem() {
          throw new DOMException("denied", "SecurityError");
        },
        setItem,
      };
    });

    test("書き込まず、保存の失敗を返すこと", () => {
      const saveStatus = appendPlayRecord(record, storage);

      expect(saveStatus).toBe("failed");
      expect(setItem).not.toHaveBeenCalled();
    });
  });

  describe("保存容量が足りない場合", () => {
    const storage: PlayRecordStorage = {
      ...createMemoryStorage(),
      setItem() {
        throw new DOMException("full", "QuotaExceededError");
      },
    };

    test("保存の失敗を返すこと", () => {
      const saveStatus = appendPlayRecord(record, storage);

      expect(saveStatus).toBe("failed");
    });

    describe("失敗を受け取る先がある場合", () => {
      const listener = vi.fn();
      let unsubscribe: () => void;

      beforeEach(() => {
        listener.mockClear();
        unsubscribe = subscribePlayRecordSaveFailed(listener);
      });

      afterEach(() => {
        unsubscribe();
      });

      test("失敗した理由を知らせること", () => {
        appendPlayRecord(record, storage);
        const reason = listener.mock.calls[0]?.[0];

        expect(reason).toMatchObject({ name: "QuotaExceededError" });
      });
    });
  });

  describe("2つのタブが互いの保存を見る前に保存する場合", () => {
    const other = createRecord("other-record", 3_000);
    let shared: ReturnType<typeof createTwoTabStorages>;

    beforeEach(() => {
      shared = createTwoTabStorages({
        [LISTED_RECORDS_KEY]: JSON.stringify([existing]),
      });
    });

    test("どちらの記録も、欠けず重ならずに残すこと", () => {
      appendPlayRecord(record, shared.tabs[0]);
      appendPlayRecord(other, shared.tabs[1]);
      shared.deliver();
      const seen = shared.tabs.map((tab) => readPlayRecords(tab));

      expect(seen).toEqual([
        [existing, record, other],
        [existing, record, other],
      ]);
    });
  });
});
