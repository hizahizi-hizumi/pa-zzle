import { useCallback, useRef, useState } from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import type { SlidePuzzleOperation } from "@/games/slide-puzzle/play/use-slide-puzzle-play";
import { isSlidePuzzleSolved } from "@/games/slide-puzzle/puzzle/state";
import {
  createSlidePuzzleExampleState,
  isSameSlidePuzzleBoard,
  type SlidePuzzleExampleState,
  type SlidePuzzleHowToPlayExample,
  tapSlidePuzzleExampleTile,
} from "@/games/slide-puzzle/ui/SlidePuzzleHowToPlayDialog/example-board";
import { useSlidePuzzleSoundEffects } from "@/games/slide-puzzle/ui/use-slide-puzzle-sound-effects";

type SlidePuzzleTouchableExample = {
  state: SlidePuzzleExampleState;
  operation: SlidePuzzleOperation | null;
  clearing: boolean;
  tap: (cellIndex: number) => void;
  finishClearing: () => void;
};

export function useTouchableExample(
  example: SlidePuzzleHowToPlayExample,
): SlidePuzzleTouchableExample {
  const [state, setState] = useState(() =>
    createSlidePuzzleExampleState(example),
  );
  const [operation, setOperation] = useState<SlidePuzzleOperation | null>(null);
  const [clearing, setClearing] = useState(false);
  const operationIdRef = useRef(0);
  const reportChange = useReportHowToPlayExampleChange();

  useSlidePuzzleSoundEffects(
    operation,
    clearing ? "clearing" : "playing",
    state.board.length - 1,
  );

  function tap(cellIndex: number): void {
    const next = tapSlidePuzzleExampleTile(state, cellIndex);
    const move = next.lastMove;
    if (next === state || move === null) {
      return;
    }
    operationIdRef.current += 1;
    const id = operationIdRef.current;
    const solved = move.type === "slid" && isSlidePuzzleSolved(next.board);
    setOperation(
      move.type === "slid"
        ? {
            id,
            type: "slid",
            slide: move.slide,
            boardBefore: move.boardBefore,
            boardAfter: next.board,
            isClearingMove: solved,
          }
        : { id, type: "invalid", tileIndex: move.tileIndex },
    );
    setState(next);
    setClearing(solved);
    reportChange(!isSameSlidePuzzleBoard(next.board, example.board));
  }

  const finishClearing = useCallback(() => setClearing(false), []);

  return { state, operation, clearing, tap, finishClearing };
}
