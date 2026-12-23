import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  type BoardPoint,
  type BoardTraceStep,
  listBoardFingerSteps,
} from "@/games/board-finger-trace";
import { LINE_CONNECT_DISPLAY_NAME } from "@/games/line-connect/display-name";
import type { LineConnectPlayNotice } from "@/games/line-connect/play/use-line-connect-play";
import {
  type LineConnectBoard as LineConnectBoardState,
  listLineConnectCells,
} from "@/games/line-connect/puzzle/board";
import {
  findLineConnectHeldHead,
  findLineConnectStrokeGoal,
  getLineConnectShownBastings,
  getLineConnectShownLines,
  type LineConnectDrawing,
} from "@/games/line-connect/puzzle/drawing";
import { listLineConnectLeftoverCells } from "@/games/line-connect/puzzle/rules";
import { getLineConnectCellName } from "@/games/line-connect/ui/board/cell-name";
import { playLineConnectClear } from "@/games/line-connect/ui/board/clear/play-line-clear";
import { LineConnectCell } from "@/games/line-connect/ui/board/LineConnectBoard/LineConnectCell";
import { useFocusFollowsLine } from "@/games/line-connect/ui/board/LineConnectBoard/use-focus-follows-line";
import { useNoticeAnimation } from "@/games/line-connect/ui/board/LineConnectBoard/use-notice-animation";
import { LineConnectFigure } from "@/games/line-connect/ui/board/LineConnectFigure";
import {
  findLineConnectPressedCell,
  getLineConnectGripShift,
} from "@/games/line-connect/ui/board/pressed-cell";

type LineConnectBoardProps = {
  board: LineConnectBoardState;
  drawing: LineConnectDrawing;
  notice: LineConnectPlayNotice | null;
  solved: boolean;
  clearing: boolean;
  interactionDisabled: boolean;
  /** チュートリアルが、次に線を通すマスとして印を付けるマス。 */
  markedCells?: readonly number[];
  onBeginStroke: (cell: number) => void;
  onTraceStroke: (steps: readonly BoardTraceStep[]) => void;
  onEndStroke: () => void;
  onCancelStroke: () => void;
  onReleaseSelection: () => void;
  onClearAnimationComplete: () => void;
};

type FingerDrag = {
  pointerId: number;
  point: BoardPoint;
  cell: number;
  gripShift: BoardPoint;
};

export function LineConnectBoard({
  board,
  drawing,
  notice,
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
  const lines = getLineConnectShownLines(board, drawing);
  const bastings = getLineConnectShownBastings(board, drawing);
  const heldHead = findLineConnectHeldHead(board, drawing);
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

  useNoticeAnimation(figureRef, notice);

  useEffect(() => {
    if (!clearing) {
      return;
    }
    return playLineConnectClear(figureRef.current, onClearAnimationComplete);
  }, [clearing, onClearAnimationComplete]);

  function toBoardPoint(
    event: ReactPointerEvent<HTMLElement>,
    shift: BoardPoint = { x: 0, y: 0 },
  ): BoardPoint {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * width + shift.x,
      y: ((event.clientY - rect.top) / rect.height) * height + shift.y,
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
    const gripShift = getLineConnectGripShift(board, cell, point);
    dragRef.current = {
      pointerId: event.pointerId,
      point: toBoardPoint(event, gripShift),
      cell,
      gripShift,
    };
    onBeginStroke(cell);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (drag === null || drag.pointerId !== event.pointerId) {
      return;
    }
    const point = toBoardPoint(event, drag.gripShift);
    const { steps, cell } = listBoardFingerSteps(
      board,
      drag.point,
      point,
      drag.cell,
      findLineConnectStrokeGoal(drawing),
    );
    dragRef.current = { ...drag, point, cell };
    if (steps.length > 0) {
      onTraceStroke(steps);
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
    if (cell === drawing.selectedCell) {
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
        bastings={bastings}
        suspendedLines={drawing.lines.map((path, line) =>
          path === lines[line] ? [[], []] : path,
        )}
        heldHead={interactionDisabled ? null : heldHead}
        leftoverCells={listLineConnectLeftoverCells(board, lines)}
        blockedStep={notice?.change === "blocked" ? notice : null}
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
            name={getLineConnectCellName(
              board,
              { lines, bastings },
              cell,
              cell === heldHead?.cell,
            )}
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
