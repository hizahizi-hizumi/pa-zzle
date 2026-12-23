import type { ZukanViewedStatuses } from "@/features/zukan/zukan-last-viewed";
import {
  readZukanLastViewed,
  writeZukanLastViewed,
} from "@/features/zukan/zukan-last-viewed-storage";
import type { BrowserStorage as PlayRecordStorage } from "@/lib/browser-storage";
import {
  createMemoryStorage,
  createTwoTabStorages,
} from "@/testing/browser-storage";

const STORAGE_KEY = "pa-zzle.zukan-last-viewed.v1";

const nanpureLevels: ZukanViewedStatuses = {
  "1": { a: "perfect", d: "attempted" },
  "3": { b: "clear" },
};

const waterSortLevels: ZukanViewedStatuses = { "2": { c: "good" } };

describe("readZukanLastViewed", () => {
  describe("一度も図鑑を見ていない場合", () => {
    const storage = createMemoryStorage();

    test("前回の状態を無しとすること", () => {
      const lastViewed = readZukanLastViewed("nanpure", storage);

      expect(lastViewed).toBeNull();
    });
  });

  describe("ほかのゲームの図鑑だけを見たことがある場合", () => {
    const storage = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({ "water-sort": waterSortLevels }),
    });

    test("前回の状態を無しとすること", () => {
      const lastViewed = readZukanLastViewed("nanpure", storage);

      expect(lastViewed).toBeNull();
    });
  });

  describe("保存全体が壊れている場合", () => {
    const storedValues: readonly (readonly [string, string])[] = [
      ["JSON として読めない", "{"],
      ["ゲームごとの対応でない", "[]"],
      ["ゲームの状態が難易度ごとの対応でない", JSON.stringify({ nanpure: [] })],
    ];
    const cases = storedValues.map(
      ([name, stored]) =>
        [name, createMemoryStorage({ [STORAGE_KEY]: stored })] as const,
    );

    test.each(cases)("前回の状態を無しとすること: %s", (_, storage) => {
      const lastViewed = readZukanLastViewed("nanpure", storage);

      expect(lastViewed).toBeNull();
    });
  });

  describe("読めない難易度や状態が混ざっている場合", () => {
    const storage = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({
        nanpure: {
          easy: { x: "perfect" },
          "1": { a: "perfect", b: "excellent", c: "attempted" },
          "2": ["a"],
          "3": { d: "clear" },
        },
      }),
    });

    test("読めない難易度と問題だけを飛ばし、ほかの状態を読むこと", () => {
      const lastViewed = readZukanLastViewed("nanpure", storage);

      expect(lastViewed).toEqual({
        "1": { a: "perfect", c: "attempted" },
        "3": { d: "clear" },
      });
    });
  });

  describe("挑戦中の問題を残す前の形で保存している場合", () => {
    const storage = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({ nanpure: { "1": { a: "great" } } }),
    });

    test("解いた問題の評価段階を読み、挑戦中の問題は無いものとすること", () => {
      const lastViewed = readZukanLastViewed("nanpure", storage);

      expect(lastViewed).toEqual({ "1": { a: "great" } });
    });
  });

  describe("保存を読めない場合", () => {
    const storage: PlayRecordStorage = {
      ...createMemoryStorage(),
      getItem() {
        throw new Error("blocked");
      },
    };

    test("前回の状態を無しとすること", () => {
      const lastViewed = readZukanLastViewed("nanpure", storage);

      expect(lastViewed).toBeNull();
    });
  });
});

describe("writeZukanLastViewed", () => {
  describe("ほかのゲームの状態を保存している場合", () => {
    let storage: PlayRecordStorage;

    beforeEach(() => {
      storage = createMemoryStorage();
      writeZukanLastViewed("water-sort", waterSortLevels, storage);
      writeZukanLastViewed("nanpure", { "1": {} }, storage);
    });

    test("そのゲームの難易度の状態を置き換え、ほかのゲームの状態を保つこと", () => {
      writeZukanLastViewed("nanpure", nanpureLevels, storage);
      const saved = [
        readZukanLastViewed("nanpure", storage),
        readZukanLastViewed("water-sort", storage),
      ];

      expect(saved).toEqual([nanpureLevels, waterSortLevels]);
    });
  });

  describe("そのゲームのほかの難易度の状態を保存している場合", () => {
    let storage: PlayRecordStorage;

    beforeEach(() => {
      storage = createMemoryStorage();
      writeZukanLastViewed("nanpure", nanpureLevels, storage);
    });

    test("渡した難易度だけを置き換え、渡していない難易度の前回の状態を残すこと", () => {
      writeZukanLastViewed("nanpure", { "3": { b: "great" } }, storage);
      const saved = readZukanLastViewed("nanpure", storage);

      expect(saved).toEqual({
        "1": { a: "perfect", d: "attempted" },
        "3": { b: "great" },
      });
    });
  });

  const listedValues = [
    ["不正なJSON", "{"],
    ["ゲームの一覧ではない値", "[]"],
    [
      "そのゲームが難易度の一覧ではない値",
      JSON.stringify({ nanpure: [], "water-sort": waterSortLevels }),
    ],
    ["読めない問題の状態を含む値", '{"nanpure":{"1":{"a":"unknown"}}}'],
  ] as const;

  describe.each(listedValues)("全ゲームを並べた値が%sの場合", (_, listed) => {
    let storage: PlayRecordStorage;

    beforeEach(() => {
      storage = createMemoryStorage({ [STORAGE_KEY]: listed });
    });

    test("並べた値を書き換えずに、今の状態を保存すること", () => {
      writeZukanLastViewed("nanpure", nanpureLevels, storage);
      const persisted = storage.getItem(STORAGE_KEY);
      const saved = readZukanLastViewed("nanpure", storage);

      expect(persisted).toBe(listed);
      expect(saved).toEqual(nanpureLevels);
    });
  });

  describe("全ゲームを並べた値がある場合", () => {
    let storage: PlayRecordStorage;

    beforeEach(() => {
      storage = createMemoryStorage({
        [STORAGE_KEY]: JSON.stringify({ nanpure: nanpureLevels }),
      });
    });

    test("渡した難易度だけを置き換えて読み出すこと", () => {
      writeZukanLastViewed("nanpure", { "3": { b: "great" } }, storage);
      const saved = readZukanLastViewed("nanpure", storage);

      expect(saved).toEqual({ ...nanpureLevels, "3": { b: "great" } });
    });
  });

  describe("難易度の値が壊れている場合", () => {
    let storage: PlayRecordStorage;

    beforeEach(() => {
      storage = createMemoryStorage({
        [`${STORAGE_KEY}:nanpure:1`]: '{"a":"unknown"}',
      });
    });

    test("今の状態で保存し直すこと", () => {
      writeZukanLastViewed("nanpure", nanpureLevels, storage);
      const saved = readZukanLastViewed("nanpure", storage);

      expect(saved).toEqual(nanpureLevels);
    });
  });

  describe("保存できない場合", () => {
    const storage: PlayRecordStorage = {
      ...createMemoryStorage(),
      setItem() {
        throw new Error("quota");
      },
    };

    test("失敗を外へ投げないこと", () => {
      const act = () => writeZukanLastViewed("nanpure", nanpureLevels, storage);

      expect(act).not.toThrow();
    });
  });

  describe("2つのタブが互いの保存を見る前に保存する場合", () => {
    const expected = [
      { "1": { a: "clear" }, "3": { b: "clear" } },
      waterSortLevels,
    ];
    let shared: ReturnType<typeof createTwoTabStorages>;

    beforeEach(() => {
      shared = createTwoTabStorages();
    });

    test("ゲームか難易度の違う状態を、どちらも残すこと", () => {
      writeZukanLastViewed("nanpure", { "1": { a: "clear" } }, shared.tabs[0]);
      writeZukanLastViewed("nanpure", { "3": { b: "clear" } }, shared.tabs[1]);
      writeZukanLastViewed("water-sort", waterSortLevels, shared.tabs[1]);
      shared.deliver();
      const seen = shared.tabs.map((tab) => [
        readZukanLastViewed("nanpure", tab),
        readZukanLastViewed("water-sort", tab),
      ]);

      expect(seen).toEqual([expected, expected]);
    });
  });
});
