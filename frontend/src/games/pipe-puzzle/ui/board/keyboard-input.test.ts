import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";
import {
  findNextPipePuzzleCell,
  isPipePuzzleLockKey,
  pipePuzzleArrowKeys,
} from "@/games/pipe-puzzle/ui/board/keyboard-input";

const { board } = parsePipePuzzleGrid(["┌─╴", "╵└╴"]);

describe("findNextPipePuzzleCell", () => {
  const cases = [
    ["隣のマスへ移る", "ArrowRight", 0, 1],
    ["下のマスへ移る", "ArrowDown", 1, 4],
    ["左の端では動かない", "ArrowLeft", 3, 3],
    ["右の端では動かない", "ArrowRight", 2, 2],
    ["下の端では動かない", "ArrowDown", 4, 4],
  ] as const;

  test.each(cases)("%sこと", (_, key, from, expected) => {
    const move = pipePuzzleArrowKeys.find(
      (candidate) => candidate.key === key,
    )!;
    const cellIndex = findNextPipePuzzleCell(board, from, move);

    expect(cellIndex).toBe(expected);
  });
});

describe("isPipePuzzleLockKey", () => {
  const cases = [
    ["小文字の l", "l", true],
    ["Caps Lock 中の L", "L", true],
    ["ほかのキー", "k", false],
  ] as const;

  test.each(cases)("%sを判定すること", (_, key, expected) => {
    const lockKey = isPipePuzzleLockKey(key);

    expect(lockKey).toBe(expected);
  });
});
