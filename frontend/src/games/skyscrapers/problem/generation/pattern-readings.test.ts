import {
  listPatternReadings,
  type PatternKind,
} from "@/games/skyscrapers/problem/generation/pattern-readings";
import {
  type CellCandidates,
  createReadingBoard,
} from "@/games/skyscrapers/problem/generation/reading-board";

type FoundReading = {
  weight: number;
  remaining: Record<number, readonly number[]>;
};

function toMask(heights: readonly number[]): number {
  return heights.reduce((mask, height) => mask | (1 << (height - 1)), 0);
}

function toHeights(mask: number): number[] {
  return Array.from({ length: 7 }, (_, index) => index + 1).filter(
    (height) => ((mask >> (height - 1)) & 1) === 1,
  );
}

function mergeEffects(
  effects: readonly CellCandidates[],
): FoundReading["remaining"] {
  const merged = new Map<number, number>();
  for (const [cell, remaining] of effects) {
    merged.set(cell, (merged.get(cell) ?? remaining) & remaining);
  }
  return Object.fromEntries(
    [...merged].map(([cell, mask]) => [cell, toHeights(mask)]),
  );
}

/** 上の行から候補を並べる。書かないマスには、どの高さも入る。 */
function findReadings(
  kind: PatternKind,
  size: number,
  leftClue: number,
  rows: readonly (readonly (readonly number[])[])[],
): FoundReading[] {
  const clues = Array.from({ length: size * 4 }, () => 0);
  clues[0] = leftClue;
  const candidates = Array.from({ length: size * size }, (_, cell) => {
    const heights = rows[Math.floor(cell / size)]?.[cell % size];
    return heights ? toMask(heights) : (1 << size) - 1;
  });
  return listPatternReadings(createReadingBoard(clues), candidates)
    .filter((reading) => reading.kind === kind)
    .map(({ weight, effects }) => ({
      weight,
      remaining: mergeEffects(effects),
    }));
}

describe("listPatternReadings", () => {
  const low = [1, 2, 3];
  const segmentCases = [
    [
      "1棟だけ見える区間では、端をいちばん高くする",
      2,
      [low, low, [4], low],
      { 0: [2, 3], 1: [1, 2] },
    ],
    [
      "全部見える区間では、手前から順に高くする",
      3,
      [low, low, [4], low],
      { 0: [1, 2], 1: [2, 3] },
    ],
    [
      "残りの見える数の分だけ、区間の手前を低くする",
      3,
      [low, low, low, [4]],
      { 0: [1, 2] },
    ],
  ] as const;

  test.each(segmentCases)(
    "いちばん高いビルの手前で、%s こと",
    (_, leftClue, row, remaining) => {
      const readings = findReadings("segment", 4, leftClue, [row]);

      expect(readings).toEqual([{ weight: 2, remaining }]);
    },
  );

  test("いちばん高いビルが決まらない行は、区間を読まないこと", () => {
    const readings = findReadings("segment", 4, 2, [[low, low, [3, 4], low]]);

    expect(readings).toEqual([]);
  });

  test("2マスに2つの高さしか入らなければ、ほかのマスからその高さを消すこと", () => {
    const readings = findReadings("group", 4, 0, [
      [
        [1, 2],
        [1, 2],
      ],
    ]);

    expect(readings).toEqual([
      { weight: 2, remaining: { 2: [3, 4], 3: [3, 4] } },
    ]);
  });

  test("2つの高さが2マスにしか入らなければ、そのマスからほかの高さを消すこと", () => {
    const high = [3, 4, 5, 6];
    const readings = findReadings("group", 6, 0, [
      [[1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6], high, high, high, high],
    ]);

    expect(readings[0]).toEqual({
      weight: 2,
      remaining: { 0: [1, 2], 1: [1, 2] },
    });
  });

  test("3マスに3つの高さしか入らなければ、ほかのマスからその高さを消すこと", () => {
    const readings = findReadings("group", 6, 0, [[low, low, low]]);

    expect(readings).toEqual([
      { weight: 3, remaining: { 3: [4, 5, 6], 4: [4, 5, 6], 5: [4, 5, 6] } },
    ]);
  });

  test("2本の行で同じ高さが同じ2列に限られれば、その列のほかの行から消すこと", () => {
    const all = [1, 2, 3, 4];
    const row = [all, all, low, low];
    const readings = findReadings("placement", 4, 0, [row, row]);

    expect(readings).toEqual([
      { weight: 4, remaining: { 8: low, 9: low, 12: low, 13: low } },
    ]);
  });
});
