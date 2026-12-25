import type { HeightMask } from "@/games/skyscrapers/problem/generation/line-arrangements";
import {
  type CellCandidates,
  findLowestHeight,
  findTallestHeight,
  isDecided,
  listCluedViews,
  type ReadingBoard,
} from "@/games/skyscrapers/problem/generation/reading-board";

export type VisibleRangeReading = {
  kind: "range";
  /** 1本の読みの重さ（思い浮かべる並びの数）と比べるための、見比べる数の目安。 */
  weight: number;
  effects: readonly CellCandidates[];
};

/** 最も多い場合と最も少ない場合の2つを見比べる。 */
const RANGE_WEIGHT = 2;

/**
 * 手前から順に並べた候補で、見えるかもしれないビルの数と、必ず見えるビルの数。
 * ビルを1棟ずつ別に見るので、同時には起こらない見え方も数え、実際より広い範囲になることがある。
 */
function countVisibleRange(masks: readonly HeightMask[]): {
  fewest: number;
  most: number;
} {
  let fewest = 0;
  let most = 0;
  let tallestOfLowest = 0;
  let tallestOfHighest = 0;
  for (const mask of masks) {
    const lowest = findLowestHeight(mask);
    const highest = findTallestHeight(mask);
    if (highest > tallestOfLowest) {
      most += 1;
    }
    if (lowest > tallestOfHighest) {
      fewest += 1;
    }
    tallestOfLowest = Math.max(tallestOfLowest, lowest);
    tallestOfHighest = Math.max(tallestOfHighest, highest);
  }
  return { fewest, most };
}

function readVisibleRange(
  inwardCells: readonly number[],
  clue: number,
  candidates: readonly HeightMask[],
): CellCandidates[] {
  return inwardCells.flatMap((cell): CellCandidates[] => {
    const mask = candidates[cell]!;
    if (isDecided(mask)) {
      return [];
    }
    let remaining = mask;
    for (let bit = 1; bit <= mask; bit <<= 1) {
      if ((mask & bit) === 0) {
        continue;
      }
      const { fewest, most } = countVisibleRange(
        inwardCells.map((other) =>
          other === cell ? bit : candidates[other]! & ~bit,
        ),
      );
      if (most < clue || fewest > clue) {
        remaining &= ~bit;
      }
    }
    return remaining === mask ? [] : [[cell, remaining]];
  });
}

/**
 * 1つのマスの高さを仮に決め、その行か列で見えるビルが最も多くても外の数字に足りないか、最も少なくても超えるなら、
 * その高さを消す。並びは数え上げない。
 * `candidates` は、行・列の重複の読みを使い切ったもの。高さを消せる読みだけを返す。
 */
export function listVisibleRangeReadings(
  board: ReadingBoard,
  candidates: readonly HeightMask[],
): VisibleRangeReading[] {
  return listCluedViews(board)
    .map(
      ({ clue, inwardCells }): VisibleRangeReading => ({
        kind: "range",
        weight: RANGE_WEIGHT,
        effects: readVisibleRange(inwardCells, clue, candidates),
      }),
    )
    .filter(({ effects }) => effects.length > 0);
}
