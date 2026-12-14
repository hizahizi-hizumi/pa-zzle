import { useRef, useState } from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import type { TakuzuOperation } from "@/games/takuzu/play/use-takuzu-play";
import { TAKUZU_BOARD_SIZE } from "@/games/takuzu/problem/problem";
import type { TakuzuTile } from "@/games/takuzu/puzzle/board";
import type { TakuzuCycleDirection } from "@/games/takuzu/puzzle/transitions";
import { animateGivenCellRejection } from "@/games/takuzu/ui/board/animate-given-cell-rejection";
import {
  createTakuzuExampleBoard,
  listTakuzuExampleCells,
  type TakuzuExampleBoard,
  tapTakuzuExampleCell,
} from "@/games/takuzu/ui/TakuzuHowToPlayDialog/example-board";
import type { TakuzuHowToPlayFigureBoard } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/figure-boards";
import { useTakuzuSoundEffects } from "@/games/takuzu/ui/use-takuzu-sound-effects";

export type TakuzuExampleTap = { figureIndex: number; rejected: boolean };

export type TakuzuTouchableExample = {
  example: TakuzuExampleBoard;
  lastTap: TakuzuExampleTap | null;
  tap: (
    figureIndex: number,
    direction: TakuzuCycleDirection,
    element: HTMLElement,
  ) => void;
};

function differsFromInitial(
  example: TakuzuExampleBoard,
  initial: TakuzuExampleBoard,
): boolean {
  const initialCells = listTakuzuExampleCells(initial);
  return listTakuzuExampleCells(example).some(
    ({ cell }, figureIndex) => cell !== initialCells[figureIndex]?.cell,
  );
}

export function useTouchableExample(
  initialBoard: TakuzuHowToPlayFigureBoard,
  changedBy: "board" | "tap" = "board",
): TakuzuTouchableExample {
  const [initial] = useState(() => createTakuzuExampleBoard(initialBoard));
  const [example, setExample] = useState(initial);
  const reportChange = useReportHowToPlayExampleChange();
  const [lastTap, setLastTap] = useState<TakuzuExampleTap | null>(null);
  const [operation, setOperation] = useState<TakuzuOperation | null>(null);
  const operationIdRef = useRef(0);

  // 例は解き終える盤面ではないので、クリア音は鳴らさない。
  useTakuzuSoundEffects(operation, "playing", TAKUZU_BOARD_SIZE);

  function notifyOperation(
    notice:
      | { type: "placed"; tile: TakuzuTile }
      | { type: "emptied" }
      | { type: "invalid"; cellIndex: number },
  ): void {
    operationIdRef.current += 1;
    setOperation({ ...notice, id: operationIdRef.current });
  }

  function tap(
    figureIndex: number,
    direction: TakuzuCycleDirection,
    element: HTMLElement,
  ): void {
    const result = tapTakuzuExampleCell(example, figureIndex, direction);
    setLastTap({ figureIndex, rejected: result.rejected });
    // 盤面が変わらない拒否操作でも、判定と手がかりを元に戻せるようにする。
    reportChange(
      changedBy === "tap" || differsFromInitial(result.example, initial),
    );
    if (result.rejected) {
      animateGivenCellRejection(element);
      notifyOperation({ type: "invalid", cellIndex: result.cellIndex });
      return;
    }
    notifyOperation(
      result.cell === null
        ? { type: "emptied" }
        : { type: "placed", tile: result.cell },
    );
    setExample(result.example);
  }

  return { example, lastTap, tap };
}
