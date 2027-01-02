import {
  createInitialTangramState,
  isInitialTangramState,
} from "@/games/tangram/puzzle/board";
import { solvedBoards } from "@/games/tangram/puzzle/board.test-support";

describe("isInitialTangramState", () => {
  const { board, solution } = solvedBoards.square;
  const initial = createInitialTangramState(board);
  const cases = [
    ["全部が始めの向きで手元にある", initial, true],
    [
      "1枚だけ回した",
      initial.with(0, { ...initial[0]!, turn: initial[0]!.turn - 1 }),
      false,
    ],
    [
      "平行四辺形だけ裏返した",
      initial.with(3, { ...initial[3]!, flipped: !initial[3]!.flipped }),
      false,
    ],
    [
      "1枚だけ始めの向きのまま影の上にある",
      initial.with(6, solution[6]!),
      false,
    ],
  ] as const;

  test.each(cases)("%s盤面を判定すること", (_, state, expected) => {
    const isInitial = isInitialTangramState(board, state);

    expect(isInitial).toBe(expected);
  });
});
