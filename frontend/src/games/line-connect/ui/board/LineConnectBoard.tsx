import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { LINE_CONNECT_DISPLAY_NAME } from "@/games/line-connect/display-name";
import {
  type LineConnectBoard as LineConnectBoardState,
  listLineConnectCells,
} from "@/games/line-connect/puzzle/board";
import {
  getLineConnectHeldGrip,
  getLineConnectShownLines,
  type LineConnectDrawing,
} from "@/games/line-connect/puzzle/drawing";
import { listLineConnectLeftoverCells } from "@/games/line-connect/puzzle/rules";
import { getLineConnectGoalCell } from "@/games/line-connect/puzzle/state";
import {
  getLineConnectGripHead,
  type LineConnectTraceStep,
} from "@/games/line-connect/puzzle/transitions";
import { animateBlockedStep } from "@/games/line-connect/ui/board/animate-blocked-step";
import { getLineConnectCellName } from "@/games/line-connect/ui/board/cell-name";
import { playLineConnectClear } from "@/games/line-connect/ui/board/clear/play-line-clear";
import {
  findLineConnectPressedCell,
  type LineConnectBoardPoint,
  listLineConnectFingerSteps,
} from "@/games/line-connect/ui/board/finger-trace";
import { LineConnectCell } from "@/games/line-connect/ui/board/LineConnectBoard/LineConnectCell";
import { useFocusFollowsLine } from "@/games/line-connect/ui/board/LineConnectBoard/use-focus-follows-line";
import { LineConnectFigure } from "@/games/line-connect/ui/board/LineConnectFigure";

type LineConnectBoardProps = {
  board: LineConnectBoardState;
  drawing: LineConnectDrawing;
  blockedStep: { id: number; cell: number | null } | null;
  solved: boolean;
  clearing: boolean;
  interactionDisabled: boolean;
  /** チュートリアルが、次に線を通すマスとして印を付けるマス。 */
  markedCells?: readonly number[];
  onBeginStroke: (cell: number) => void;
  onTraceStroke: (step: LineConnectTraceStep) => void;
  onEndStroke: () => void;
  onCancelStroke: () => void;
  onReleaseSelection: () => void;
  onClearAnimationComplete: () => void;
};

type FingerDrag = {
  pointerId: number;
  point: LineConnectBoardPoint;
  cell: number;
};

export function LineConnectBoard({
  board,
  drawing,
  blockedStep,
  solved,
  clearing,
  interactionDisabled,
  markedCells = [],
  onBeginStroke,
  onTraceStroke,
  onEndStroke,
  onCancelStroke,
  onReleaseSelection,
  onClearAnimationComplete,
}: LineConnectBoardProps) {
  const { width, height } = board;
  const boardRef = useRef<HTMLDivElement>(null);
  const figureRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<FingerDrag | null>(null);
  const { stroke, selection } = drawing;
  const lines = getLineConnectShownLines(board, drawing);
  const heldGrip = getLineConnectHeldGrip(drawing);
  const heldHead = heldGrip === null ? null : getLineConnectGripHead(heldGrip);
  const [focusedCell, setFocusedCell] = useState(board.pairs[0]![0]);

  useFocusFollowsLine(boardRef, board, drawing);

  // なぞった直後のボタンの click が届くよう、touchstart の既定の動作を止める。React は touchstart を passive で受けるので、直接受ける。
  useEffect(() => {
    const boardElement = boardRef.current;
    if (boardElement === null) {
      return;
    }
    function preventDefault(event: TouchEvent) {
      event.preventDefault();
    }
    boardElement.addEventListener("touchstart", preventDefault, {
      passive: false,
    });
    return () => boardElement.removeEventListener("touchstart", preventDefault);
  }, []);

  useLayoutEffect(() => {
    if (blockedStep !== null && blockedStep.cell !== null) {
      animateBlockedStep(figureRef.current, blockedStep.cell);
    }
  }, [blockedStep]);

  useEffect(() => {
    if (!clearing) {
      return;
    }
    return playLineConnectClear(figureRef.current, onClearAnimationComplete);
  }, [clearing, onClearAnimationComplete]);

  function toBoardPoint(
    event: ReactPointerEvent<HTMLElement>,
  ): LineConnectBoardPoint {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * width,
      y: ((event.clientY - rect.top) / rect.height) * height,
    };
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    const isMainButton = event.pointerType !== "mouse" || event.button === 0;
    if (
      interactionDisabled ||
      !event.isPrimary ||
      !isMainButton ||
      dragRef.current
    ) {
      return;
    }
    const point = toBoardPoint(event);
    const cell = findLineConnectPressedCell(board, drawing, point);
    if (cell === null) {
      return;
    }
    // マウスの選択やドラッグを始めない。
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = { pointerId: event.pointerId, point, cell };
    onBeginStroke(cell);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (drag === null || drag.pointerId !== event.pointerId) {
      return;
    }
    const point = toBoardPoint(event);
    const { steps, cell } = listLineConnectFingerSteps(
      board,
      drag.point,
      point,
      drag.cell,
      stroke === null
        ? null
        : getLineConnectGoalCell(board, stroke.line, stroke.path),
    );
    dragRef.current = { ...drag, point, cell };
    for (const step of steps) {
      onTraceStroke(step);
    }
  }

  function takeDrag(event: ReactPointerEvent<HTMLDivElement>): boolean {
    if (dragRef.current?.pointerId !== event.pointerId) {
      return false;
    }
    dragRef.current = null;
    return true;
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (takeDrag(event)) {
      onEndStroke();
    }
  }

  function handlePointerCancel(event: ReactPointerEvent<HTMLDivElement>) {
    if (takeDrag(event)) {
      onCancelStroke();
    }
  }

  function pressCell(cell: number) {
    if (selection !== null && cell === getLineConnectGripHead(selection)) {
      onReleaseSelection();
      return;
    }
    onBeginStroke(cell);
    onEndStroke();
  }

  return (
    <div
      ref={boardRef}
      role="group"
      aria-label={`${LINE_CONNECT_DISPLAY_NAME}盤面 ${height}行${width}列`}
      className="relative size-full touch-none select-none [-webkit-touch-callout:none]"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onLostPointerCapture={handlePointerCancel}
      onContextMenu={(event) => event.preventDefault()}
    >
      <LineConnectFigure
        ref={figureRef}
        board={board}
        lines={lines}
        suspendedLines={drawing.lines.map((path, line) =>
          path === lines[line] ? [] : path,
        )}
        heldGrip={interactionDisabled ? null : heldGrip}
        leftoverCells={listLineConnectLeftoverCells(board, lines)}
        solved={solved}
      />
      <div
        className="pointer-events-none relative grid size-full"
        style={{
          gridTemplateColumns: `repeat(${width}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${height}, minmax(0, 1fr))`,
        }}
      >
        {listLineConnectCells(board).map((cell) => (
          <LineConnectCell
            key={cell}
            cell={cell}
            name={getLineConnectCellName(board, lines, cell, cell === heldHead)}
            disabled={interactionDisabled}
            isTabStop={cell === focusedCell}
            marked={markedCells.includes(cell)}
            onPress={pressCell}
            onFocus={setFocusedCell}
          />
        ))}
      </div>
    </div>
  );
}
