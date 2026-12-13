import { useRef, useState } from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import {
  createMinesweeperFlagOperation,
  createMinesweeperOpeningOperation,
  type MinesweeperOperation,
} from "@/games/minesweeper/play/use-minesweeper-play";
import type { MinesweeperInputMode } from "@/games/minesweeper/ui/board/MinesweeperBoard";
import {
  chordMinesweeperExampleCell,
  createMinesweeperExampleBoard,
  isMinesweeperExampleChanged,
  type MinesweeperExampleBoard,
  type MinesweeperHowToPlayFigureRows,
  revealMinesweeperExampleCell,
  toggleMinesweeperExampleFlag,
} from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/example-board";
import { useMinesweeperSoundEffects } from "@/games/minesweeper/ui/use-minesweeper-sound-effects";

export type MinesweeperTouchableExample = {
  example: MinesweeperExampleBoard;
  mode: MinesweeperInputMode;
  changeMode: (mode: MinesweeperInputMode) => void;
  revealCell: (cellIndex: number) => void;
  toggleFlag: (cellIndex: number) => void;
  chordCell: (cellIndex: number) => void;
};

export function useTouchableExample(
  rows: MinesweeperHowToPlayFigureRows,
  initialMode: MinesweeperInputMode = "reveal",
): MinesweeperTouchableExample {
  const [initial] = useState(() => ({
    example: createMinesweeperExampleBoard(rows),
    mode: initialMode,
  }));
  const [example, setExample] = useState(initial.example);
  const [mode, setMode] = useState(initial.mode);
  const [operation, setOperation] = useState<MinesweeperOperation | null>(null);
  const operationIdRef = useRef(0);
  const reportChange = useReportHowToPlayExampleChange();

  useMinesweeperSoundEffects(operation, "playing");

  function apply(
    next: MinesweeperExampleBoard,
    createOperation: (id: number) => MinesweeperOperation,
  ): void {
    if (next === example) {
      return;
    }
    operationIdRef.current += 1;
    setOperation(createOperation(operationIdRef.current));
    setExample(next);
    reportChange(
      isMinesweeperExampleChanged(next, initial.example) ||
        mode !== initial.mode,
    );
  }

  function revealCell(cellIndex: number): void {
    const next = revealMinesweeperExampleCell(example, cellIndex);
    apply(next, (id) =>
      createMinesweeperOpeningOperation(
        id,
        cellIndex,
        example.puzzle,
        next.puzzle,
      ),
    );
  }

  function chordCell(cellIndex: number): void {
    const next = chordMinesweeperExampleCell(example, cellIndex);
    apply(next, (id) =>
      createMinesweeperOpeningOperation(
        id,
        cellIndex,
        example.puzzle,
        next.puzzle,
      ),
    );
  }

  function toggleFlag(cellIndex: number): void {
    const next = toggleMinesweeperExampleFlag(example, cellIndex);
    apply(next, (id) =>
      createMinesweeperFlagOperation(id, cellIndex, next.puzzle),
    );
  }

  function changeMode(nextMode: MinesweeperInputMode): void {
    setMode(nextMode);
    reportChange(
      isMinesweeperExampleChanged(example, initial.example) ||
        nextMode !== initial.mode,
    );
  }

  return { example, mode, changeMode, revealCell, toggleFlag, chordCell };
}
