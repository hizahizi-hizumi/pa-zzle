import { useEffect, useRef, useState } from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import {
  createFleetPuzzleLineOperation,
  createFleetPuzzleStrokeEndOperation,
  createFleetPuzzleStrokeOperation,
  type FleetPuzzleOperation,
} from "@/games/fleet-puzzle/play/operation";
import { SETTLE_DELAY_MS } from "@/games/fleet-puzzle/play/settle-delay";
import type { FleetPuzzleShipDecision } from "@/games/fleet-puzzle/play/ship-decision";
import { useShipDecision } from "@/games/fleet-puzzle/play/use-ship-decision";
import type {
  FleetPuzzleBoard,
  FleetPuzzleLine,
  FleetPuzzleMarks,
} from "@/games/fleet-puzzle/puzzle/board";
import {
  type FleetPuzzleStroke,
  fillFleetPuzzleLineWater,
  paintFleetPuzzleStroke,
  previewFleetPuzzleStroke,
} from "@/games/fleet-puzzle/puzzle/transitions";
import { differsFromInitialFleetPuzzleExample } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/example-board";
import {
  type FleetPuzzleHowToPlayBoard,
  parseFleetPuzzleFigure,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/figure-boards";
import { useFleetPuzzleSoundEffects } from "@/games/fleet-puzzle/ui/use-fleet-puzzle-sound-effects";

export type FleetPuzzleTouchableExample = {
  board: FleetPuzzleBoard;
  /** 指を離した後の盤面。 */
  marks: FleetPuzzleMarks;
  /** 指を離す前の操作も塗った盤面。 */
  shownMarks: FleetPuzzleMarks;
  /** 決まりに反した知らせと判定に使う盤面。 */
  settledMarks: FleetPuzzleMarks;
  operation: FleetPuzzleOperation | null;
  shipDecision: FleetPuzzleShipDecision | null;
  traceStroke: (stroke: FleetPuzzleStroke) => void;
  endStroke: (stroke: FleetPuzzleStroke) => void;
  cancelStroke: () => void;
  pressLine: (line: FleetPuzzleLine) => void;
};

export function useTouchableExample(
  example: FleetPuzzleHowToPlayBoard,
): FleetPuzzleTouchableExample {
  const [{ board, marks: initialMarks }] = useState(() =>
    parseFleetPuzzleFigure(example),
  );
  const [marks, setMarks] = useState(initialMarks);
  const [stroke, setStroke] = useState<FleetPuzzleStroke | null>(null);
  // 海へ押し進める途中の船に知らせを反応させないよう、押して置いたばかりの船は数えない。
  const [unsettledCellIndex, setUnsettledCellIndex] = useState<number | null>(
    null,
  );
  const [operation, setOperation] = useState<FleetPuzzleOperation | null>(null);
  const operationIdRef = useRef(0);
  const reportChange = useReportHowToPlayExampleChange();

  const pressing = stroke !== null;
  useEffect(() => {
    if (unsettledCellIndex === null || pressing) {
      return;
    }
    const timer = window.setTimeout(
      () => setUnsettledCellIndex(null),
      SETTLE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [unsettledCellIndex, pressing]);

  const shownMarks =
    stroke === null ? marks : previewFleetPuzzleStroke(board, marks, stroke);

  const settledMarks =
    unsettledCellIndex === null ? marks : marks.with(unsettledCellIndex, null);
  const shipDecision = useShipDecision({
    board,
    settledMarks,
    operation,
    playing: true,
    round: 0,
  });
  useFleetPuzzleSoundEffects(operation, shipDecision, "playing", 0);

  function getNextOperationId(): number {
    operationIdRef.current += 1;
    return operationIdRef.current;
  }

  function notify(next: FleetPuzzleOperation | null): void {
    if (next !== null) {
      setOperation(next);
    }
  }

  function applyMarks(next: FleetPuzzleMarks): void {
    if (next !== marks) {
      setMarks(next);
      reportChange(differsFromInitialFleetPuzzleExample(example, next));
    }
  }

  return {
    board,
    marks,
    shownMarks,
    settledMarks,
    operation,
    shipDecision,
    traceStroke(nextStroke) {
      if (nextStroke.cellIndices[0] !== unsettledCellIndex) {
        setUnsettledCellIndex(null);
      }
      setStroke(nextStroke);
      notify(
        createFleetPuzzleStrokeOperation(getNextOperationId(), {
          start: marks,
          before: shownMarks,
          after: previewFleetPuzzleStroke(board, marks, nextStroke),
        }),
      );
    },
    endStroke(endedStroke) {
      const next = paintFleetPuzzleStroke(board, marks, endedStroke);
      const [startIndex = null] = endedStroke.cellIndices;
      const pressedShip =
        next !== marks &&
        endedStroke.firstNeighborIndex === null &&
        startIndex !== null &&
        next[startIndex] === "ship";
      setStroke(null);
      setUnsettledCellIndex(pressedShip ? startIndex : null);
      notify(
        createFleetPuzzleStrokeEndOperation(
          getNextOperationId(),
          board,
          endedStroke,
          { start: marks, before: shownMarks, after: next },
        ),
      );
      applyMarks(next);
    },
    cancelStroke() {
      setStroke(null);
    },
    pressLine(line) {
      const next = fillFleetPuzzleLineWater(board, marks, line);
      setUnsettledCellIndex(null);
      notify(
        createFleetPuzzleLineOperation(getNextOperationId(), board, {
          line,
          before: marks,
          after: next,
        }),
      );
      applyMarks(next);
    },
  };
}
