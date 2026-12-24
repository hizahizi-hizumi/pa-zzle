import { cleanup, renderHook } from "@testing-library/react";

import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
import type { FleetPuzzleMarks } from "@/games/fleet-puzzle/puzzle/board";
import { useCompletion } from "@/games/fleet-puzzle/ui/board/use-completion";

type Props = {
  marks: FleetPuzzleMarks;
  operation: FleetPuzzleOperation | null;
  completed: boolean;
};

const size = 3;
const blankMarks: FleetPuzzleMarks = Array(size * size).fill(null);
const solvedMarks = blankMarks.with(2, "ship");

afterEach(cleanup);

describe("useCompletion", () => {
  function renderCompletion(initialProps: Props) {
    return renderHook((props: Props) => useCompletion({ size, ...props }), {
      initialProps,
    });
  }

  test("解けるまでは返さないこと", () => {
    const { result } = renderCompletion({
      marks: solvedMarks,
      operation: null,
      completed: false,
    });

    expect(result.current).toBeNull();
  });

  test("塗っていないマスを、霧の残っていたマスとして返すこと", () => {
    const { result } = renderCompletion({
      marks: solvedMarks,
      operation: null,
      completed: true,
    });

    expect(result.current?.mistCellIndices).toEqual([0, 1, 3, 4, 5, 6, 7, 8]);
  });

  test("最後の操作で変わったマスから晴らすこと", () => {
    const { result } = renderCompletion({
      marks: solvedMarks,
      operation: { id: 0, type: "ship-placed", cellIndices: [2] },
      completed: true,
    });

    expect(result.current?.originCellIndex).toBe(2);
  });

  test("待ったでクリアしたときは、待ったで変わったマスから晴らすこと", () => {
    const { result, rerender } = renderCompletion({
      marks: solvedMarks.with(6, "ship"),
      operation: { id: 0, type: "ship-placed", cellIndices: [6] },
      completed: false,
    });
    rerender({ marks: solvedMarks, operation: null, completed: true });

    expect(result.current?.originCellIndex).toBe(6);
  });

  test("最後に手を入れたマスが分からないときは、中央から晴らすこと", () => {
    const { result } = renderCompletion({
      marks: solvedMarks,
      operation: null,
      completed: true,
    });

    expect(result.current?.originCellIndex).toBe(4);
  });
});
