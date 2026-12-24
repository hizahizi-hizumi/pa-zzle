import type { City } from "@/games/skyscrapers/problem/generation/city";
import type { ClueNumbers } from "@/games/skyscrapers/problem/generation/reading-board";

/**
 * 読むモデルの誤りを問題集に残さないための、別の探索。
 * 読むモデルの表と読みは使わず、並びを行と列に置いて、決まりと外の数字だけで確かめる。
 */

type LineHeights = readonly number[];

/** 行を上から、続けて列を左から、それぞれまだ残っている並び。 */
type LineChoices = readonly (readonly LineHeights[])[];

function listLineHeights(
  size: number,
  near: number,
  far: number,
): readonly LineHeights[] {
  const found: number[][] = [];
  function extend(
    heights: number[],
    tallest: number,
    visibleCount: number,
  ): void {
    if (heights.length === size) {
      let farTallest = 0;
      let farVisibleCount = 0;
      for (const height of heights.toReversed()) {
        if (height > farTallest) {
          farTallest = height;
          farVisibleCount += 1;
        }
      }
      if (
        (near === 0 || near === visibleCount) &&
        (far === 0 || far === farVisibleCount)
      ) {
        found.push(heights);
      }
      return;
    }
    for (let height = 1; height <= size; height += 1) {
      if (!heights.includes(height)) {
        extend(
          [...heights, height],
          Math.max(tallest, height),
          visibleCount + (height > tallest ? 1 : 0),
        );
      }
    }
  }
  extend([], 0, 0);
  return found;
}

/** 決まりと外の数字を全部満たす街を、`limit` 個まで返す。 */
export function listSkyscrapersSolutions(
  clues: ClueNumbers,
  limit: number,
): City[] {
  const size = clues.length / 4;
  const solutions: City[] = [];
  const initial = Array.from({ length: size * 2 }, (_, line) =>
    listLineHeights(size, clues[line * 2]!, clues[line * 2 + 1]!),
  );

  /** 交わる行と列が、同じマスにどの高さも共有できない並びを、変わらなくなるまで除く。 */
  function narrow(lines: LineChoices): LineChoices {
    let current = lines;
    while (true) {
      const possible = current.map((choices) => {
        const heightsByPlace = Array.from({ length: size }, () => 0);
        for (const heights of choices) {
          for (let place = 0; place < size; place += 1) {
            heightsByPlace[place]! |= 1 << heights[place]!;
          }
        }
        return heightsByPlace;
      });
      const next = current.map((choices, line) => {
        const order = line % size;
        const firstCrossing = line < size ? size : 0;
        const kept = choices.filter((heights) => {
          for (let place = 0; place < size; place += 1) {
            const crossing = possible[firstCrossing + place]![order]!;
            if (((crossing >> heights[place]!) & 1) === 0) {
              return false;
            }
          }
          return true;
        });
        return kept.length === choices.length ? choices : kept;
      });
      if (next.every((choices, line) => choices === current[line])) {
        return current;
      }
      current = next;
    }
  }

  function search(candidates: LineChoices): void {
    const lines = narrow(candidates);
    if (lines.some((choices) => choices.length === 0)) {
      return;
    }
    const open = lines.flatMap((choices, line) =>
      choices.length > 1 ? [line] : [],
    );
    if (open.length === 0) {
      solutions.push(lines.slice(0, size).flatMap(([heights]) => heights!));
      return;
    }
    const narrowest = open.reduce((best, line) =>
      lines[line]!.length < lines[best]!.length ? line : best,
    );
    for (const chosen of lines[narrowest]!) {
      if (solutions.length >= limit) {
        return;
      }
      search(
        lines.map((choices, line) => (line === narrowest ? [chosen] : choices)),
      );
    }
  }

  search(initial);
  return solutions;
}
