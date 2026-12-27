import {
  type PlayAttempt,
  toPlayStartKey,
} from "@pa-zzle/shared/records/play-attempt";
import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import {
  abandonPlayAttempt,
  readPlayAttempts,
  removeClearedPlayAttempts,
  startPlayAttempt,
} from "@/features/records/play-attempt-storage";
import { subscribePlayEnded } from "@/features/records/play-ended";
import { appendPlayRecord } from "@/features/records/storage";
import { listUnsentKeys } from "@/features/records/sync/unsent-marks";
import type { BrowserStorage as PlayRecordStorage } from "@/lib/browser-storage";
import {
  createMemoryStorage,
  createTwoTabStorages,
} from "@/testing/browser-storage";

const LISTED_ATTEMPTS_KEY = "pa-zzle.play-attempts.v1";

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

const brokenListedAttempts = [
  ["不正なJSON", "not-json"],
  ["空文字", ""],
  ["配列ではない値", "{}"],
  ["一部の試行が壊れた一覧", JSON.stringify([attempt, { gameId: "broken" }])],
] as const;

const recordOfAttempt: PlayRecord = {
  id: "test-game:1000:4000",
  gameId: "test-game",
  startedAt: 1_000,
  completedAt: 4_000,
  payloadVersion: 1,
  payload: {},
};

const savedAt = 3_000;

let storage: PlayRecordStorage;

beforeEach(() => {
  storage = createMemoryStorage();
  vi.spyOn(Date, "now").mockReturnValue(savedAt);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("startPlayAttempt", () => {
  describe("同じプレイを始めている場合", () => {
    beforeEach(() => {
      startPlayAttempt(attempt, storage);
    });

    test("重ねて保存しないこと", () => {
      startPlayAttempt(attempt, storage);
      const attempts = readPlayAttempts(storage);

      expect(attempts).toEqual([{ ...attempt, updatedAt: savedAt }]);
    });
  });

  describe("保存した試行を読み出せない場合", () => {
    const setItem = vi.fn();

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

    test("書き込まないこと", () => {
      startPlayAttempt(attempt, storage);

      expect(setItem).not.toHaveBeenCalled();
    });
  });
});

describe("readPlayAttempts", () => {
  describe("後に始めた試行を先に保存している場合", () => {
    const later = createAttempt(2_000);

    beforeEach(() => {
      startPlayAttempt(later, storage);
      startPlayAttempt(attempt, storage);
    });

    test("始めた順に読み出すこと", () => {
      const attempts = readPlayAttempts(storage);

      expect(attempts).toEqual([
        { ...attempt, updatedAt: savedAt },
        { ...later, updatedAt: savedAt },
      ]);
    });
  });
});

describe("abandonPlayAttempt", () => {
  describe("始めた試行がある場合", () => {
    const onPlayEnded = vi.fn();
    let unsubscribe: () => void;

    beforeEach(() => {
      onPlayEnded.mockClear();
      unsubscribe = subscribePlayEnded(onPlayEnded);
      startPlayAttempt(attempt, storage);
    });

    afterEach(() => {
      unsubscribe();
    });

    test("未送信の印を付け、プレイの終わりを知らせること", () => {
      const countAfterStart = onPlayEnded.mock.calls.length;
      abandonPlayAttempt(attempt, abandonment, storage);
      const unsentKeys = listUnsentKeys("attempt", storage);

      expect(unsentKeys).toEqual([toPlayStartKey(attempt)]);
      expect(countAfterStart).toBe(0);
      expect(onPlayEnded).toHaveBeenCalledOnce();
    });
  });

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

      expect(attempts).toEqual([
        { ...attempt, abandonment, updatedAt: abandonment.abandonedAt },
      ]);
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

describe("同じ時刻に開始・離脱・復帰が続いた場合", () => {
  beforeEach(() => {
    vi.mocked(Date.now).mockReturnValue(1_000);
  });

  test("後の状態ほど大きい更新時刻と、その時の状況を残すこと", () => {
    startPlayAttempt({ ...attempt, context: "started" }, storage);
    const [started] = readPlayAttempts(storage);
    abandonPlayAttempt(
      { ...attempt, context: "abandoned" },
      { ...abandonment, abandonedAt: 1_000 },
      storage,
    );
    const [abandoned] = readPlayAttempts(storage);
    startPlayAttempt({ ...attempt, context: "resumed" }, storage);
    const [resumed] = readPlayAttempts(storage);

    expect([started, abandoned, resumed]).toMatchObject([
      { updatedAt: 1_000, context: "started" },
      { updatedAt: 1_001, context: "abandoned" },
      { updatedAt: 1_002, context: "resumed" },
    ]);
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

  test("プレイを妨げないこと", () => {
    startPlayAttempt(attempt);
    abandonPlayAttempt(attempt, abandonment);
    const attempts = readPlayAttempts();

    expect(attempts).toEqual([]);
  });
});

describe("全試行を並べた値がある場合", () => {
  const abandoned = { ...createAttempt(2_000), abandonment };
  const listed = JSON.stringify([attempt, abandoned]);

  beforeEach(() => {
    storage = createMemoryStorage({ [LISTED_ATTEMPTS_KEY]: listed });
  });

  test("並べた値を書き換えずに、離脱と復帰を重ねて読み出すこと", () => {
    abandonPlayAttempt(attempt, abandonment, storage);
    startPlayAttempt(createAttempt(2_000), storage);
    const attempts = readPlayAttempts(storage);
    const persisted = storage.getItem(LISTED_ATTEMPTS_KEY);

    expect(attempts).toEqual([
      { ...attempt, abandonment, updatedAt: abandonment.abandonedAt },
      { ...createAttempt(2_000), updatedAt: abandonment.abandonedAt + 1 },
    ]);
    expect(persisted).toBe(listed);
  });
});

describe.each(brokenListedAttempts)(
  "全試行を並べた値が%sの場合",
  (_, listed) => {
    beforeEach(() => {
      storage = createMemoryStorage({ [LISTED_ATTEMPTS_KEY]: listed });
      appendPlayRecord(recordOfAttempt, storage);
    });

    test("開始・離脱・完了のどの保存でも上書きしないこと", () => {
      startPlayAttempt(createAttempt(2_000), storage);
      abandonPlayAttempt(createAttempt(2_000), abandonment, storage);
      removeClearedPlayAttempts(storage);
      const persisted = storage.getItem(LISTED_ATTEMPTS_KEY);

      expect(persisted).toBe(listed);
    });
  },
);

describe("同じプレイの試行の値が壊れている場合", () => {
  const key = `${LISTED_ATTEMPTS_KEY}:1000:test-game`;

  beforeEach(() => {
    storage = createMemoryStorage({ [key]: "null" });
    appendPlayRecord(recordOfAttempt, storage);
  });

  test("開始・離脱・完了のどの保存でも上書きしないこと", () => {
    startPlayAttempt(attempt, storage);
    abandonPlayAttempt(attempt, abandonment, storage);
    removeClearedPlayAttempts(storage);
    const persisted = storage.getItem(key);

    expect(persisted).toBe("null");
  });
});

describe("2つのタブが互いの保存を見る前に保存する場合", () => {
  const other = createAttempt(2_000);
  const expected = [
    { ...attempt, abandonment, updatedAt: abandonment.abandonedAt },
    { ...other, abandonment, updatedAt: abandonment.abandonedAt },
  ];
  let shared: ReturnType<typeof createTwoTabStorages>;

  beforeEach(() => {
    shared = createTwoTabStorages();
  });

  test("どちらの試行の開始と離脱も、欠けず重ならずに残すこと", () => {
    startPlayAttempt(attempt, shared.tabs[0]);
    startPlayAttempt(other, shared.tabs[1]);
    abandonPlayAttempt(attempt, abandonment, shared.tabs[0]);
    abandonPlayAttempt(other, abandonment, shared.tabs[1]);
    shared.deliver();
    const seen = shared.tabs.map((tab) => readPlayAttempts(tab));

    expect(seen).toEqual([expected, expected]);
  });

  test("一方のクリアで試行を除いても、もう一方の試行を残すこと", () => {
    startPlayAttempt(attempt, shared.tabs[0]);
    startPlayAttempt(other, shared.tabs[1]);
    appendPlayRecord(recordOfAttempt, shared.tabs[0]);
    removeClearedPlayAttempts(shared.tabs[0]);
    shared.deliver();
    const seen = shared.tabs.map((tab) => readPlayAttempts(tab));

    expect(seen).toEqual([
      [{ ...other, updatedAt: savedAt }],
      [{ ...other, updatedAt: savedAt }],
    ]);
  });
});
