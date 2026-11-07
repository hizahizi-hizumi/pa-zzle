import type { PlayRecord } from "@/features/records/play-record";
import {
  appendPlayRecord,
  findPlayRecord,
  readPlayRecords,
  writePlayRecords,
} from "@/features/records/storage";
import type { BrowserStorage as PlayRecordStorage } from "@/lib/browser-storage";

function createMemoryStorage(
  initialValue: string | null = null,
): PlayRecordStorage {
  let value = initialValue;
  return {
    getItem() {
      return value;
    },
    setItem(_key, nextValue) {
      value = nextValue;
    },
  };
}

function createRecord(id: string): PlayRecord {
  return {
    id,
    gameId: "test-game",
    startedAt: 1_000,
    completedAt: 2_000,
    payloadVersion: 1,
    payload: { value: 1 },
  };
}

test("保存したプレイ記録を読み出せること", () => {
  const storage = createMemoryStorage();
  const record = createRecord("record-1");

  const saveStatus = appendPlayRecord(record, storage);
  const records = readPlayRecords(storage);

  expect(saveStatus).toBe("saved");
  expect(records).toEqual([record]);
});

test("同じプレイ記録を重複保存しないこと", () => {
  const storage = createMemoryStorage();
  const record = createRecord("record-1");
  appendPlayRecord(record, storage);

  const saveStatus = appendPlayRecord(record, storage);
  const records = readPlayRecords(storage);

  expect(saveStatus).toBe("duplicate");
  expect(records).toHaveLength(1);
});

test("壊れた保存値を履歴として扱わないこと", () => {
  const storage = createMemoryStorage("not-json");

  const records = readPlayRecords(storage);

  expect(records).toEqual([]);
});

test("保存領域へアクセスできなくても画面用の読み出しを継続できること", () => {
  const localStorage = vi
    .spyOn(window, "localStorage", "get")
    .mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });

  const records = readPlayRecords();

  expect(records).toEqual([]);
  localStorage.mockRestore();
});

describe("findPlayRecord", () => {
  const records = [createRecord("record-1"), createRecord("record-2")];
  const storage = createMemoryStorage(JSON.stringify(records));

  test("記録 ID の記録を返すこと", () => {
    const record = findPlayRecord("record-2", storage);

    expect(record).toEqual(records[1]);
  });

  test("保存されていない記録 ID には null を返すこと", () => {
    const record = findPlayRecord("record-3", storage);

    expect(record).toBeNull();
  });
});

const PLAY_RECORDS_KEY = "pa-zzle.play-records.v1";

const unreadableStoredRecords = [
  ["不正なJSON", "not-json"],
  ["空文字", ""],
  ["配列ではない値", "{}"],
  [
    "一部の記録が壊れた履歴",
    JSON.stringify([createRecord("existing-record"), { id: "broken" }]),
  ],
] as const;

describe("appendPlayRecord", () => {
  const record = createRecord("new-record");

  describe.each(unreadableStoredRecords)("保存値が%sの場合", (_, stored) => {
    let storage: PlayRecordStorage;

    beforeEach(() => {
      storage = createMemoryStorage(stored);
    });

    test("上書きせず、保存の失敗を返すこと", () => {
      const saveStatus = appendPlayRecord(record, storage);
      const persisted = storage.getItem(PLAY_RECORDS_KEY);

      expect(saveStatus).toBe("failed");
      expect(persisted).toBe(stored);
    });
  });

  describe("保存した履歴を読み出せない場合", () => {
    const setItem = vi.fn();
    const storage: PlayRecordStorage = {
      getItem() {
        throw new DOMException("denied", "SecurityError");
      },
      setItem,
    };

    test("書き込まず、保存の失敗を返すこと", () => {
      const saveStatus = appendPlayRecord(record, storage);

      expect(saveStatus).toBe("failed");
      expect(setItem).not.toHaveBeenCalled();
    });
  });

  describe("保存容量が足りない場合", () => {
    const stored = JSON.stringify([createRecord("existing-record")]);
    const storage: PlayRecordStorage = {
      getItem() {
        return stored;
      },
      setItem() {
        throw new DOMException("full", "QuotaExceededError");
      },
    };

    test("保存の失敗を返すこと", () => {
      const saveStatus = appendPlayRecord(record, storage);

      expect(saveStatus).toBe("failed");
    });
  });
});

describe("writePlayRecords", () => {
  const stored = "not-json";
  const storage = createMemoryStorage(stored);

  test("壊れた保存値を上書きせず、保存できなかったことを返すこと", () => {
    const saved = writePlayRecords([createRecord("new-record")], storage);
    const persisted = storage.getItem(PLAY_RECORDS_KEY);

    expect(saved).toBe(false);
    expect(persisted).toBe(stored);
  });
});
