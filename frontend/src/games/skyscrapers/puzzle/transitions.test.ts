import { createEmptySkyscrapersCity } from "@/games/skyscrapers/puzzle/board";
import {
  clearSkyscrapersLot,
  toggleSkyscraper,
  toggleSkyscrapersMemo,
} from "@/games/skyscrapers/puzzle/transitions";

const size = 3;
const empty = createEmptySkyscrapersCity(size);
const built = toggleSkyscraper(size, empty, 4, 2);
const noted = toggleSkyscrapersMemo(
  size,
  toggleSkyscrapersMemo(size, empty, 4, 3),
  4,
  1,
);

describe("toggleSkyscraper", () => {
  const cases = [
    ["空き地", empty, 2, 2],
    ["違う高さのビル", built, 3, 3],
    ["同じ高さのビル", built, 2, null],
  ] as const;

  test.each(cases)(
    "%s のマスに、押した高さを反映すること",
    (_, city, height, expected) => {
      const result = toggleSkyscraper(size, city, 4, height);

      expect(result.heights[4]).toBe(expected);
    },
  );

  test("建てたビルの下にメモを残すこと", () => {
    const result = toggleSkyscraper(size, noted, 4, 2);

    expect(result.memos[4]).toEqual([1, 3]);
  });

  const refusedCases = [
    ["盤面の大きさより高い", 4, 4],
    ["盤面の外の", 9, 1],
  ] as const;

  test.each(refusedCases)("%s ビルは建てないこと", (_, cellIndex, height) => {
    const result = toggleSkyscraper(size, empty, cellIndex, height);

    expect(result).toBe(empty);
  });
});

describe("toggleSkyscrapersMemo", () => {
  test("空き地のメモに、低い順に書き足すこと", () => {
    const result = toggleSkyscrapersMemo(size, noted, 4, 2);

    expect(result.memos[4]).toEqual([1, 2, 3]);
  });

  test("書いてある高さをもう一度押すと消すこと", () => {
    const result = toggleSkyscrapersMemo(size, noted, 4, 3);

    expect(result.memos[4]).toEqual([1]);
  });

  test("ビルのあるマスには書かないこと", () => {
    const result = toggleSkyscrapersMemo(size, built, 4, 1);

    expect(result).toBe(built);
  });
});

describe("clearSkyscrapersLot", () => {
  const builtOverMemo = toggleSkyscraper(size, noted, 4, 2);

  test("ビルがあれば、メモを残してビルだけを消すこと", () => {
    const result = clearSkyscrapersLot(builtOverMemo, 4);

    expect(result).toEqual(noted);
  });

  test("空き地なら、メモを全部消すこと", () => {
    const result = clearSkyscrapersLot(noted, 4);

    expect(result).toEqual(empty);
  });

  test("何も無い空き地では何も変えないこと", () => {
    const result = clearSkyscrapersLot(empty, 4);

    expect(result).toBe(empty);
  });
});
