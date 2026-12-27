import type { ProblemRandom } from "@/games/problem-seed";
import { shuffleProblemValues } from "@/games/problem-seed";
import { countMaskHeights } from "@/games/skyscrapers/problem/generation/line-arrangements";
import { listPatternReadings } from "@/games/skyscrapers/problem/generation/pattern-readings";
import {
  type Candidates,
  type ClueNumbers,
  createClueCandidates,
  createReadingBoard,
  hasArrangement,
  isDecided,
  isLineOpen,
  readLine,
  settleDuplicates,
} from "@/games/skyscrapers/problem/generation/reading-board";

/**
 * 当てずっぽうの前に、どこまで読むか。
 * - `colors-only`: 外の数字を読まず、盤面が赤で知らせる所だけを見る。
 * - `basic`: 基本の読み。
 * - `light`: 重さ `LIGHT_WEIGHT_LIMIT` までの1本の読みと、形の読み。
 */
export type TrialReader = "colors-only" | "basic" | "light";

export type TrialResult = {
  solved: boolean;
  /** 赤か行き詰まりを見て取り下げたビルの数。 */
  demolishedCount: number;
};

export type TrialInput = {
  clues: ClueNumbers;
  reader: TrialReader;
  random: ProblemRandom;
  /** 取り下げがこれを超えたら、解けなかったものとして止める。 */
  demolitionLimit: number;
};

const LIGHT_WEIGHT_LIMIT = 6;

/** 読める所まで読み、止まったら候補のいちばん少ないマスに当てずっぽうで建て、赤か行き詰まりで戻す人。 */
export function traceSkyscrapersTrialSolve({
  clues,
  reader,
  random,
  demolitionLimit,
}: TrialInput): TrialResult {
  const board = createReadingBoard(clues);
  let demolishedCount = 0;

  /** 赤くなるか行き詰まったら `false`。 */
  function readAhead(candidates: Candidates): boolean {
    while (true) {
      if (!settleDuplicates(board, candidates)) {
        return false;
      }
      const failed = board.lines.some(
        (line) =>
          !isLineOpen(line, candidates) &&
          !hasArrangement(board, line, candidates),
      );
      if (failed) {
        return false;
      }
      if (reader !== "light") {
        return true;
      }
      let progressed = false;
      for (const line of board.lines) {
        if (!isLineOpen(line, candidates)) {
          continue;
        }
        const reading = readLine(board, line, candidates);
        if (!reading) {
          return false;
        }
        if (
          reading.effects.length > 0 &&
          reading.weight <= LIGHT_WEIGHT_LIMIT
        ) {
          for (const [cell, remaining] of reading.effects) {
            candidates[cell]! &= remaining;
          }
          progressed = true;
          break;
        }
      }
      if (progressed) {
        continue;
      }
      const patterns = listPatternReadings(board, candidates);
      if (patterns.length === 0) {
        return true;
      }
      for (const [cell, remaining] of patterns.flatMap(
        ({ effects }) => effects,
      )) {
        candidates[cell]! &= remaining;
      }
    }
  }

  function demolish(count: number): "failed" | "stopped" {
    demolishedCount += Math.max(1, count);
    return demolishedCount > demolitionLimit ? "stopped" : "failed";
  }

  function build(
    candidates: Candidates,
    builtBefore: number,
  ): "solved" | "failed" | "stopped" {
    const consistent = readAhead(candidates);
    const builtCount = candidates.filter(isDecided).length;
    if (!consistent) {
      return demolish(builtCount - builtBefore);
    }
    const openCells = candidates.flatMap((mask, cell) =>
      isDecided(mask) ? [] : [{ cell, mask }],
    );
    if (openCells.length === 0) {
      return "solved";
    }
    const fewest = Math.min(
      ...openCells.map(({ mask }) => countMaskHeights(mask)),
    );
    const [{ cell, mask } = openCells[0]!] = shuffleProblemValues(
      openCells.filter((open) => countMaskHeights(open.mask) === fewest),
      random,
    );
    const heights = Array.from(
      { length: board.size },
      (_, index) => 1 << index,
    ).filter((bit) => (mask & bit) !== 0);
    for (const bit of shuffleProblemValues(heights, random)) {
      const guessed = [...candidates];
      guessed[cell] = bit;
      const outcome = build(guessed, builtCount);
      if (outcome !== "failed") {
        return outcome;
      }
    }
    return demolish(builtCount - builtBefore);
  }

  const initial: Candidates =
    reader === "colors-only"
      ? Array.from(
          { length: board.size * board.size },
          () => board.table.fullMask,
        )
      : createClueCandidates(board);
  return { solved: build(initial, 0) === "solved", demolishedCount };
}
