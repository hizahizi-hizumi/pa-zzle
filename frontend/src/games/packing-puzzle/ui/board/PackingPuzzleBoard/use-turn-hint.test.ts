import { act, cleanup, renderHook } from "@testing-library/react";

import { createInitialPackingPuzzleState } from "@/games/packing-puzzle/puzzle/board";
import { parseFilledBoard } from "@/games/packing-puzzle/puzzle/board.test-support";
import { tapPackingPuzzlePiece } from "@/games/packing-puzzle/puzzle/transitions";
import { useTurnHint } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/use-turn-hint";

const { board } = parseFilledBoard(["AAAB#", "AABBB", "DD##C", "DDCCC"]);
const initial = createInitialPackingPuzzleState(board);
const waitMs = 60_000;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function renderHint(enabled = true) {
  const { result, rerender } = renderHook(
    (puzzleState: typeof initial) =>
      useTurnHint({ board, puzzleState, enabled, touching: false }),
    { initialProps: initial },
  );
  return { rerender, getNudgedPiece: () => result.current };
}

describe("useTurnHint", () => {
  test("問題を開いたら、まだどれも動かさないこと", () => {
    const { getNudgedPiece } = renderHint();

    expect(getNudgedPiece()).toBeNull();
  });

  test("始めの並びのまま手が止まると、1つだけを回りかけさせること", () => {
    const { getNudgedPiece } = renderHint();

    act(() => vi.advanceTimersByTime(waitMs));

    expect(getNudgedPiece()).not.toBeNull();
  });

  test("一度触ったら、始めの並びに戻しても動かさないこと", () => {
    const { getNudgedPiece, rerender } = renderHint();

    rerender(tapPackingPuzzlePiece(board, initial, 0));
    rerender(initial);
    act(() => vi.advanceTimersByTime(waitMs));

    expect(getNudgedPiece()).toBeNull();
  });

  test("伝えない盤面では、動かさないこと", () => {
    const { getNudgedPiece } = renderHint(false);

    act(() => vi.advanceTimersByTime(waitMs));

    expect(getNudgedPiece()).toBeNull();
  });
});
