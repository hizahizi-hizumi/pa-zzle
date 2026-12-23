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
  return {
    rerender,
    listTypes: () =>
      board.pieces.map((_, pieceIndex) => result.current(pieceIndex)?.type),
  };
}

describe("useTurnHint", () => {
  test("問題を開いたら、全部のピースを回りながら並べること", () => {
    const { listTypes } = renderHint();

    expect(listTypes()).toEqual(board.pieces.map(() => "arrival"));
  });

  test("始めの並びのまま手が止まると、1つだけを回りかけさせること", () => {
    const { listTypes } = renderHint();

    act(() => vi.advanceTimersByTime(waitMs));

    expect(listTypes().filter((type) => type === "nudge")).toHaveLength(1);
  });

  test("一度触ったら、始めの並びに戻しても動かさないこと", () => {
    const { listTypes, rerender } = renderHint();

    rerender(tapPackingPuzzlePiece(board, initial, 0));
    rerender(initial);
    act(() => vi.advanceTimersByTime(waitMs));

    expect(listTypes()).toEqual(board.pieces.map(() => undefined));
  });

  test("伝えない盤面では、動かさないこと", () => {
    const { listTypes } = renderHint(false);

    act(() => vi.advanceTimersByTime(waitMs));

    expect(listTypes()).toEqual(board.pieces.map(() => undefined));
  });
});
