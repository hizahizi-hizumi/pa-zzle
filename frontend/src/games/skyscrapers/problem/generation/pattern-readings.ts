import {
  countMaskHeights,
  type HeightMask,
} from "@/games/skyscrapers/problem/generation/line-arrangements";
import {
  type CellCandidates,
  isDecided,
  type ReadingBoard,
} from "@/games/skyscrapers/problem/generation/reading-board";

/**
 * 並びを数え上げずに、形を見つけて高さを消す読み。
 *
 * - `segment`（見える区間）: 残りの中でいちばん高いビルが決まると、その奥は見えないので、手前の区間に残りの見える数を当てる。
 *   区間の中で、端の読みをもう一度当てる。全部見えるなら手前から順に高くなる。1棟だけ見えるなら端がいちばん高い。
 * - `group`（高さの組）: 行か列の2マス（3マス）に入る高さが2つ（3つ）に限られれば、ほかのマスからその高さを消す。
 *   2つ（3つ）の高さが入るマスが2マス（3マス）に限られれば、そのマスからほかの高さを消す。
 * - `placement`（置き場所）: 同じ高さの入るマスが、2本の行で同じ2つの列に限られれば、その2列のほかの行から消す。
 *   行と列を入れ替えても同じ。
 */
export type PatternKind = "segment" | "group" | "placement";

export type PatternReading = {
  kind: PatternKind;
  /** 1本の読みの重さ（思い浮かべる並びの数）と比べるための、見比べる数の目安。 */
  weight: number;
  effects: readonly CellCandidates[];
};

const SEGMENT_WEIGHT = 2;
const PAIR_WEIGHT = 2;
const TRIPLE_WEIGHT = 3;
const PLACEMENT_WEIGHT = 4;

type VisibleSegment = {
  /** 見る側から順に。 */
  cells: readonly number[];
  visibleCount: number;
};

function findTallestHeight(mask: HeightMask): number {
  return 32 - Math.clz32(mask);
}

function findLowestHeight(mask: HeightMask): number {
  return findTallestHeight(mask & -mask);
}

/** いちばん高いビルが決まっている限り、その手前へ区間を縮める。 */
function listVisibleSegments(
  { lines, clues }: ReadingBoard,
  candidates: readonly HeightMask[],
): VisibleSegment[] {
  return lines.flatMap(({ cells }, index) =>
    (
      [
        [clues[index * 2]!, cells],
        [clues[index * 2 + 1]!, cells.toReversed()],
      ] as const
    ).flatMap(([clue, inwardCells]) => {
      if (clue === 0) {
        return [];
      }
      const segments: VisibleSegment[] = [];
      let segment: VisibleSegment = { cells: inwardCells, visibleCount: clue };
      while (segment.cells.length > 0) {
        const tallest = segment.cells.findIndex(
          (cell) =>
            isDecided(candidates[cell]!) &&
            segment.cells.every(
              (other) =>
                other === cell || candidates[other]! < candidates[cell]!,
            ),
        );
        if (tallest < 0) {
          break;
        }
        segment = {
          cells: segment.cells.slice(0, tallest),
          visibleCount: segment.visibleCount - 1,
        };
        segments.push(segment);
      }
      return segments;
    }),
  );
}

function readSegment(
  { cells, visibleCount }: VisibleSegment,
  candidates: readonly HeightMask[],
): CellCandidates[] {
  const masks = cells.map((cell) => candidates[cell]!);
  const lowest = masks.map(findLowestHeight);
  const highest = masks.map(findTallestHeight);
  const last = cells.length - 1;
  const segmentTallest = Math.max(...highest);
  for (let distance = 0; distance <= last; distance += 1) {
    highest[distance] = Math.min(
      highest[distance]!,
      segmentTallest - Math.max(0, visibleCount - 1 - distance),
    );
  }
  if (visibleCount === cells.length) {
    for (let distance = 1; distance <= last; distance += 1) {
      lowest[distance] = Math.max(lowest[distance]!, lowest[distance - 1]! + 1);
    }
    for (let distance = last - 1; distance >= 0; distance -= 1) {
      highest[distance] = Math.min(
        highest[distance]!,
        highest[distance + 1]! - 1,
      );
    }
  }
  if (visibleCount === 1) {
    lowest[0] = Math.max(
      findTallestOfLowest(
        masks.reduce((union, mask) => union | mask, 0),
        cells.length,
      ),
      lowest[0]!,
      ...lowest.slice(1).map((height) => height + 1),
    );
    for (let distance = 1; distance <= last; distance += 1) {
      highest[distance] = Math.min(highest[distance]!, highest[0]! - 1);
    }
  }
  return cells.flatMap((cell, distance): CellCandidates[] => {
    const mask = candidates[cell]!;
    const remaining =
      mask &
      ((1 << Math.max(0, highest[distance]!)) - 1) &
      ~((1 << (lowest[distance]! - 1)) - 1);
    return remaining === mask ? [] : [[cell, remaining]];
  });
}

/** 低いほうから `count` 個の高さを取ったときの、いちばん高いもの。 */
function findTallestOfLowest(mask: HeightMask, count: number): number {
  let rest = mask;
  for (let taken = 1; taken < count; taken += 1) {
    rest &= rest - 1;
  }
  return findLowestHeight(rest);
}

function listCombinations<Item>(
  items: readonly Item[],
  count: number,
): Item[][] {
  if (count === 0) {
    return [[]];
  }
  return items.flatMap((item, index) =>
    listCombinations(items.slice(index + 1), count - 1).map((rest) => [
      item,
      ...rest,
    ]),
  );
}

const orderCombinations = new Map<number, readonly (readonly number[])[]>();

function listOrderCombinations(
  length: number,
  count: number,
): readonly (readonly number[])[] {
  const key = length * 10 + count;
  const known = orderCombinations.get(key);
  if (known) {
    return known;
  }
  const combinations = listCombinations(
    Array.from({ length }, (_, order) => order),
    count,
  );
  orderCombinations.set(key, combinations);
  return combinations;
}

/** `openCells` は1本の未定のマス。決まった高さは、もう候補から消えている。 */
function readGroups(
  openCells: readonly number[],
  candidates: readonly HeightMask[],
  count: number,
): CellCandidates[] {
  if (openCells.length <= count) {
    return [];
  }
  const effects: CellCandidates[] = [];
  const openHeights = openCells.reduce(
    (union, cell) => union | candidates[cell]!,
    0,
  );
  for (const orders of listOrderCombinations(openCells.length, count)) {
    let inside = 0;
    let outside = 0;
    for (const [order, cell] of openCells.entries()) {
      if (orders.includes(order)) {
        inside |= candidates[cell]!;
      } else {
        outside |= candidates[cell]!;
      }
    }
    const onlyInside = openHeights & ~outside;
    const [removed, kept] =
      countMaskHeights(inside) === count
        ? [inside, null]
        : countMaskHeights(onlyInside) === count
          ? [0, onlyInside]
          : [0, null];
    for (const [order, cell] of openCells.entries()) {
      const mask = candidates[cell]!;
      const remaining = orders.includes(order)
        ? mask & (kept ?? mask)
        : mask & ~removed;
      if (remaining !== mask) {
        effects.push([cell, remaining]);
      }
    }
  }
  return effects;
}

function readPlacements(
  { size }: ReadingBoard,
  candidates: readonly HeightMask[],
): CellCandidates[] {
  const effects: CellCandidates[] = [];
  const orders = Array.from({ length: size }, (_, order) => order);
  for (const getCell of [
    (line: number, place: number) => line * size + place,
    (line: number, place: number) => place * size + line,
  ]) {
    for (let bit = 1; bit < 1 << size; bit <<= 1) {
      const placesByLine = orders.map((line) =>
        orders.reduce(
          (places, place) =>
            (candidates[getCell(line, place)]! & bit) === 0
              ? places
              : places | (1 << place),
          0,
        ),
      );
      for (const [first, second] of listOrderCombinations(size, 2)) {
        const places = placesByLine[first!]!;
        if (
          countMaskHeights(places) !== 2 ||
          places !== placesByLine[second!]
        ) {
          continue;
        }
        for (const line of orders) {
          if (line === first || line === second) {
            continue;
          }
          for (const place of orders) {
            const cell = getCell(line, place);
            if (
              ((places >> place) & 1) === 1 &&
              (candidates[cell]! & bit) !== 0
            ) {
              effects.push([cell, candidates[cell]! & ~bit]);
            }
          }
        }
      }
    }
  }
  return effects;
}

/** `candidates` は、行・列の重複の読みを使い切ったもの。高さを消せる読みだけを返す。 */
export function listPatternReadings(
  board: ReadingBoard,
  candidates: readonly HeightMask[],
): PatternReading[] {
  const segments = listVisibleSegments(board, candidates).map(
    (segment): PatternReading => ({
      kind: "segment",
      weight: SEGMENT_WEIGHT,
      effects: readSegment(segment, candidates),
    }),
  );
  const groups = board.lines.flatMap(({ cells }): PatternReading[] => {
    const openCells = cells.filter((cell) => !isDecided(candidates[cell]!));
    return [
      {
        kind: "group",
        weight: PAIR_WEIGHT,
        effects: readGroups(openCells, candidates, 2),
      },
      {
        kind: "group",
        weight: TRIPLE_WEIGHT,
        effects: readGroups(openCells, candidates, 3),
      },
    ];
  });
  return [
    ...segments,
    ...groups,
    {
      kind: "placement",
      weight: PLACEMENT_WEIGHT,
      effects: readPlacements(board, candidates),
    } as const,
  ].filter(({ effects }) => effects.length > 0);
}
