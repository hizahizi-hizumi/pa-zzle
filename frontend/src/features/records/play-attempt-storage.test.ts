import type { PlayAttempt } from "@/features/records/play-attempt";
import {
  abandonPlayAttempt,
  readPlayAttempts,
  removeClearedPlayAttempts,
  startPlayAttempt,
} from "@/features/records/play-attempt-storage";
import type { PlayRecord } from "@/features/records/play-record";
import { appendPlayRecord } from "@/features/records/storage";
import type { BrowserStorage as PlayRecordStorage } from "@/lib/browser-storage";

function createMemoryStorage(
  initial: Record<string, string> = {},
): PlayRecordStorage {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
  };
}

function createAttempt(startedAt: number): PlayAttempt {
  return {
    gameId: "test-game",
    startedAt,
    start: { difficulty: "3", problemIdentity: { seed: "a" } },
    abandonment: null,
  };
}

const attempt = createAttempt(1_000);

const abandonment = { abandonedAt: 5_000, progress: { elapsedMs: 4_000 } };

const recordOfAttempt: PlayRecord = {
  id: "test-game:1000:4000",
  gameId: "test-game",
  startedAt: 1_000,
  completedAt: 4_000,
  payloadVersion: 1,
  payload: {},
};

let storage: PlayRecordStorage;

beforeEach(() => {
  storage = createMemoryStorage();
});

describe("startPlayAttempt", () => {
  describe("同じプレイを始めている場合", () => {
    beforeEach(() => {
      startPlayAttempt(attempt, storage);
    });

    test("重ねて保存しないこと", () => {
      startPlayAttempt(attempt, storage);
      const attempts = readPlayAttempts(storage);

      expect(attempts).toEqual([attempt]);
    });
  });
});

describe("abandonPlayAttempt", () => {
  describe("離脱を記録済みの場合", () => {
    beforeEach(() => {
      startPlayAttempt(attempt, storage);
      abandonPlayAttempt(attempt, abandonment, storage);
    });

    test("最初に離れたときの進み具合を残すこと", () => {
      abandonPlayAttempt(
        attempt,
        { abandonedAt: 8_000, progress: { elapsedMs: 7_000 } },
        storage,
      );
      const attempts = readPlayAttempts(storage);

      expect(attempts).toEqual([{ ...attempt, abandonment }]);
    });
  });

  describe("完了記録がある場合", () => {
    beforeEach(() => {
      startPlayAttempt(attempt, storage);
      appendPlayRecord(recordOfAttempt, storage);
    });

    test("離脱を保存しないこと", () => {
      abandonPlayAttempt(attempt, abandonment, storage);
      const stored = readPlayAttempts(storage)[0]?.abandonment;

      expect(stored).toBeNull();
    });
  });
});

describe("removeClearedPlayAttempts", () => {
  const abandonedAttempt = createAttempt(2_000);
  const unfinishedAttempt = createAttempt(3_000);

  beforeEach(() => {
    startPlayAttempt(attempt, storage);
    startPlayAttempt(abandonedAttempt, storage);
    abandonPlayAttempt(abandonedAttempt, abandonment, storage);
    startPlayAttempt(unfinishedAttempt, storage);
    appendPlayRecord(recordOfAttempt, storage);
  });

  test("クリアした試行だけを除き、離脱と未完了の試行を残すこと", () => {
    removeClearedPlayAttempts(storage);
    const remaining = readPlayAttempts(storage).map(
      ({ startedAt }) => startedAt,
    );

    expect(remaining).toEqual([2_000, 3_000]);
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

  test("プレイを妨げないこと", () => {
    startPlayAttempt(attempt);
    abandonPlayAttempt(attempt, abandonment);
    const attempts = readPlayAttempts();

    expect(attempts).toEqual([]);
  });
});

describe("保存した試行を読み取れない場合", () => {
  const PLAY_ATTEMPTS_KEY = "pa-zzle.play-attempts.v1";
  const unreadableStoredAttempts = [
    ["不正なJSON", "not-json"],
    ["空文字", ""],
    ["配列ではない値", "{}"],
    ["一部の試行が壊れた一覧", JSON.stringify([attempt, { gameId: "broken" }])],
  ] as const;

  describe.each(unreadableStoredAttempts)("保存値が%sの場合", (_, stored) => {
    beforeEach(() => {
      storage = createMemoryStorage({ [PLAY_ATTEMPTS_KEY]: stored });
      appendPlayRecord(recordOfAttempt, storage);
    });

    test("開始・離脱・完了のどの保存でも上書きしないこと", () => {
      startPlayAttempt(createAttempt(2_000), storage);
      abandonPlayAttempt(createAttempt(2_000), abandonment, storage);
      removeClearedPlayAttempts(storage);
      const persisted = storage.getItem(PLAY_ATTEMPTS_KEY);

      expect(persisted).toBe(stored);
    });
  });

  describe("読み出しを拒まれる場合", () => {
    const setItem = vi.fn();
    const deniedStorage: PlayRecordStorage = {
      getItem() {
        throw new DOMException("denied", "SecurityError");
      },
      setItem,
    };

    test("書き込まないこと", () => {
      startPlayAttempt(attempt, deniedStorage);

      expect(setItem).not.toHaveBeenCalled();
    });
  });
});
