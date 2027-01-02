import {
  findNextTsumeReversiCell,
  tsumeReversiArrowKeys,
} from "@/games/tsume-reversi/ui/board/keyboard-input";

describe("findNextTsumeReversiCell", () => {
  const cases = [
    ["隣のマスへ移る", "ArrowRight", 0, 1],
    ["下のマスへ移る", "ArrowDown", 1, 7],
    ["盤の左の端では動かない", "ArrowLeft", 6, 6],
    ["盤の下の端では動かない", "ArrowDown", 32, 32],
  ] as const;

  test.each(cases)("%sこと", (_, key, from, expected) => {
    const move = tsumeReversiArrowKeys.find(
      (candidate) => candidate.key === key,
    )!;
    const cellIndex = findNextTsumeReversiCell(from, move);

    expect(cellIndex).toBe(expected);
  });
});
