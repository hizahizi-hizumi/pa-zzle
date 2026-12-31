import { fireEvent, render, screen } from "@testing-library/react";
import { vi } from "vitest";

import type { MinesweeperVisibleCell } from "@/games/minesweeper/session/session";
import { MinesweeperBoard } from "@/games/minesweeper/ui/board/MinesweeperBoard";

describe("MinesweeperBoard", () => {
  const cells: readonly MinesweeperVisibleCell[] = [
    { state: "hidden" },
    { state: "revealed", adjacentMineCount: 1, settled: false },
    { state: "hidden" },
    { state: "hidden" },
  ];
  let onRevealCell: (cellIndex: number) => void;
  let onToggleFlag: (cellIndex: number) => void;
  let onChordCell: (cellIndex: number) => void;

  beforeEach(() => {
    onRevealCell = vi.fn();
    onToggleFlag = vi.fn();
    onChordCell = vi.fn();
  });

  test("開示モードで未開示マスを押すと開示操作を通知すること", () => {
    render(
      <MinesweeperBoard
        rows={2}
        columns={2}
        cells={cells}
        mode="reveal"
        interactionDisabled={false}
        onRevealCell={onRevealCell}
        onToggleFlag={onToggleFlag}
        onChordCell={onChordCell}
      />,
    );

    fireEvent.click(screen.getByLabelText("マス 1 未開示"));

    expect(onRevealCell).toHaveBeenCalledWith(0);
  });

  test("旗モードで未開示マスを押すと旗操作を通知すること", () => {
    render(
      <MinesweeperBoard
        rows={2}
        columns={2}
        cells={cells}
        mode="flag"
        interactionDisabled={false}
        onRevealCell={onRevealCell}
        onToggleFlag={onToggleFlag}
        onChordCell={onChordCell}
      />,
    );

    fireEvent.click(screen.getByLabelText("マス 1 未開示"));

    expect(onToggleFlag).toHaveBeenCalledWith(0);
  });

  test("開示モードで開示済み数字を押すとchord操作を通知すること", () => {
    render(
      <MinesweeperBoard
        rows={2}
        columns={2}
        cells={cells}
        mode="reveal"
        interactionDisabled={false}
        onRevealCell={onRevealCell}
        onToggleFlag={onToggleFlag}
        onChordCell={onChordCell}
      />,
    );

    fireEvent.click(screen.getByLabelText("マス 2 開示済み 1"));

    expect(onChordCell).toHaveBeenCalledWith(1);
  });

  test("旗モードで開示済み数字を押しても盤面を開示しないこと", () => {
    render(
      <MinesweeperBoard
        rows={2}
        columns={2}
        cells={cells}
        mode="flag"
        interactionDisabled={false}
        onRevealCell={onRevealCell}
        onToggleFlag={onToggleFlag}
        onChordCell={onChordCell}
      />,
    );

    fireEvent.click(screen.getByLabelText("マス 2 開示済み 1"));

    expect(onChordCell).not.toHaveBeenCalled();
    expect(onRevealCell).not.toHaveBeenCalled();
    expect(onToggleFlag).not.toHaveBeenCalled();
  });

  describe("旗と地雷が見えている場合", () => {
    beforeEach(() => {
      render(
        <MinesweeperBoard
          rows={1}
          columns={2}
          cells={[{ state: "flagged" }, { state: "mine", flagged: false }]}
          mode="reveal"
          interactionDisabled={false}
          onRevealCell={onRevealCell}
          onToggleFlag={onToggleFlag}
          onChordCell={onChordCell}
        />,
      );
    });

    test.each([
      ["旗", "マス 1 旗"],
      ["地雷", "マス 2 地雷"],
    ])("%sのマスに名前を付け、数字ではなく絵を出すこと", (_, name) => {
      const cell = screen.getByRole("button", { name });

      expect(cell.querySelector("svg")).not.toBeNull();
      expect(cell.textContent).toBe("");
    });
  });
});
