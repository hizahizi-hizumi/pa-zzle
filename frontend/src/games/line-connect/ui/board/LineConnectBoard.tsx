import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import {
  getTutorialSpotlightAreaColorStyle,
  TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE,
} from "@/components/TutorialSpotlight";
import {
  type BoardPoint,
  type BoardTraceStep,
  listBoardFingerSteps,
} from "@/games/board-finger-trace";
import { LINE_CONNECT_DISPLAY_NAME } from "@/games/line-connect/display-name";
import type { LineConnectPlayNotice } from "@/games/line-connect/play/use-line-connect-play";
import { findLineConnectBastingAt } from "@/games/line-connect/puzzle/basting";
import {
  getLineConnectCellPosition,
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
import type { LineConnectCellCue } from "@/games/line-connect/ui/board/cell-cue";
import { getLineConnectCellName } from "@/games/line-connect/ui/board/cell-name";
import {
  type LineConnectClearPlayback,
  playLineConnectClear,
} from "@/games/line-connect/ui/board/clear/play-line-clear";
import { LineConnectCell } from "@/games/line-connect/ui/board/LineConnectBoard/LineConnectCell";
import { useFocusFollowsLine } from "@/games/line-connect/ui/board/LineConnectBoard/use-focus-follows-line";
import { useNoticeAnimation } from "@/games/line-connect/ui/board/LineConnectBoard/use-notice-animation";
import { useRecentCuts } from "@/games/line-connect/ui/board/LineConnectBoard/use-recent-cuts";
import { LineConnectFigure } from "@/games/line-connect/ui/board/LineConnectFigure";
import { LINE_CONNECT_CLOTH_COLOR } from "@/games/line-connect/ui/board/line-colors";
import {
  findLineConnectPressedCell,
  getLineConnectGripShift,
} from "@/games/line-connect/ui/board/pressed-cell";
import { cn } from "@/lib/utils";

type LineConnectBoardProps = {
  board: LineConnectBoardState;
  drawing: LineConnectDrawing;
  notice: LineConnectPlayNotice | null;
  solved: boolean;
  clearing: boolean;
  interactionDisabled: boolean;
  cues?: readonly LineConnectCellCue[];
  /** 線の通っていないことを示すマス。渡さなければ、全部つないだ後に残ったマス。 */
  leftoverCells?: readonly number[];
  /** 覆いから抜くマス。盤面を覆わないときは `null`。 */
  spotlitCells?: readonly number[] | null;
  touchScrollLock?: LineConnectTouchScrollLock;
  onBeginStroke: (cell: number) => void;
  onTraceStroke: (steps: readonly BoardTraceStep[]) => void;
  onEndStroke: () => void;
  onCancelStroke: () => void;
  onReleaseSelection: () => void;
  /** 完成の演出を、仕上がった姿まで飛ばした。 */
  onClearSkip?: () => void;
  onClearAnimationComplete: () => void;
};

/**
 * 指で画面を送らせない所。`"threads"` は、丸と引いた糸の上だけで止め、ほかのマスは押す操作だけを受ける。
 * 盤面を並べて縦に送る画面で使う。
 */
export type LineConnectTouchScrollLock = "board" | "threads";

const TOUCH_TARGET_MIN_PX = 44;

const TOUCH_LOCK_ATTRIBUTE = "data-touch-lock-cell";

function isTouchLockTarget(target: EventTarget | null): boolean {
  return target instanceof Element && target.hasAttribute(TOUCH_LOCK_ATTRIBUTE);
}

function getTouchLockStyle(
  board: LineConnectBoardState,
  cell: number,
): CSSProperties {
  const { row, column } = getLineConnectCellPosition(board, cell);
  return {
    left: `${((column + 0.5) / board.width) * 100}%`,
    top: `${((row + 0.5) / board.height) * 100}%`,
    width: `max(${100 / board.width}%, ${TOUCH_TARGET_MIN_PX}px)`,
    height: `max(${100 / board.height}%, ${TOUCH_TARGET_MIN_PX}px)`,
  };
}

type FingerDrag = {
  pointerId: number;
  point: BoardPoint;
  cell: number;
  gripShift: BoardPoint;
};

/** 画面を送るためかもしれない、置いたばかりの指。 */
type PendingTouchPress = { pointerId: number; cell: number };

export function LineConnectBoard({
  board,
  drawing,
  notice,
  solved,
  clearing,
  interactionDisabled,
  cues = [],
  leftoverCells,
  spotlitCells = null,
  touchScrollLock = "board",
  onBeginStroke,
  onTraceStroke,
  onEndStroke,
  onCancelStroke,
  onReleaseSelection,
  onClearSkip,
  onClearAnimationComplete,
}: LineConnectBoardProps) {
  const { width, height } = board;
  const boardRef = useRef<HTMLDivElement>(null);
  const figureRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<FingerDrag | null>(null);
  const pendingTouchPressRef = useRef<PendingTouchPress | null>(null);
  const clearPlaybackRef = useRef<LineConnectClearPlayback | null>(null);
  const lines = getLineConnectShownLines(board, drawing);
  const bastings = getLineConnectShownBastings(board, drawing);
  const heldHead = findLineConnectHeldHead(board, drawing);
  const [focusedCell, setFocusedCell] = useState(board.pairs[0]![0]);

  useFocusFollowsLine(boardRef, board, drawing, setFocusedCell);

  // なぞった直後のボタンの click が届くよう、touchstart の既定の動作を止める。React は touchstart を passive で受けるので、直接受ける。
  useEffect(() => {
    const boardElement = boardRef.current;
    if (boardElement === null) {
      return;
    }
    function preventDefault(event: TouchEvent) {
      if (touchScrollLock === "board" || isTouchLockTarget(event.target)) {
        event.preventDefault();
      }
    }
    boardElement.addEventListener("touchstart", preventDefault, {
      passive: false,
    });
    return () => boardElement.removeEventListener("touchstart", preventDefault);
  }, [touchScrollLock]);

  const recentCuts = useRecentCuts(notice);
  useNoticeAnimation(figureRef, notice);

  // 仕上がった姿を1コマ先に見せないよう、描かれる前に動かし始める。
  useLayoutEffect(() => {
    if (!clearing) {
      return;
    }
    const playback = playLineConnectClear(
      figureRef.current,
      onClearAnimationComplete,
    );
    clearPlaybackRef.current = playback;
    return () => {
      clearPlaybackRef.current = null;
      playback.cancel();
    };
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
    if (clearPlaybackRef.current?.skip()) {
      onClearSkip?.();
    }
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
    if (
      event.pointerType === "touch" &&
      touchScrollLock === "threads" &&
      !isTouchLockTarget(event.target)
    ) {
      pendingTouchPressRef.current = { pointerId: event.pointerId, cell };
      return;
    }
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

  function takePendingTouchPress(
    event: ReactPointerEvent<HTMLDivElement>,
  ): PendingTouchPress | null {
    const pending = pendingTouchPressRef.current;
    if (pending?.pointerId !== event.pointerId) {
      return null;
    }
    pendingTouchPressRef.current = null;
    return pending;
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    const pending = takePendingTouchPress(event);
    if (pending !== null) {
      onBeginStroke(pending.cell);
      onEndStroke();
      return;
    }
    if (takeDrag(event)) {
      onEndStroke();
    }
  }

  // 画面を送り始めると、ブラウザが指を取って pointercancel を送る。
  function handlePointerCancel(event: ReactPointerEvent<HTMLDivElement>) {
    takePendingTouchPress(event);
    if (takeDrag(event)) {
      onCancelStroke();
    }
  }

  function pressCell(cell: number) {
    // 選んだしつけ糸は、指とマウスで押したときと同じく、もう一度押すと消す。
    if (
      cell === drawing.selectedCell &&
      findLineConnectBastingAt(drawing.bastings, cell) === null
    ) {
      onReleaseSelection();
      return;
    }
    onBeginStroke(cell);
    onEndStroke();
  }

  // 握っているマスは線の印で分かるので、触る所の印を重ねない。
  const shownCues = cues.filter(
    ({ kind, cell }) => kind !== "mark" || cell !== heldHead?.cell,
  );

  const touchLockCells =
    touchScrollLock === "threads" && !interactionDisabled
      ? [
          ...new Set([
            ...board.pairs.flat(),
            ...lines.flat(2),
            ...bastings.flat(),
          ]),
        ]
      : [];

  return (
    <div
      ref={boardRef}
      role="group"
      aria-label={`${LINE_CONNECT_DISPLAY_NAME}盤面 ${height}行${width}列`}
      {...(spotlitCells !== null && {
        [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "",
        style: getTutorialSpotlightAreaColorStyle(LINE_CONNECT_CLOTH_COLOR),
      })}
      className={cn(
        "relative size-full select-none [-webkit-touch-callout:none]",
        touchScrollLock === "board" && "touch-none",
      )}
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
        recentCuts={recentCuts}
        heldHead={interactionDisabled ? null : heldHead}
        leftoverCells={
          leftoverCells ??
          // 仮につながった姿では、まだ全部つないでいない。
          (drawing.stroke?.moved
            ? []
            : listLineConnectLeftoverCells(board, lines))
        }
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
            cue={shownCues.find((cue) => cue.cell === cell)}
            spotlit={spotlitCells?.includes(cell) ?? false}
            onPress={pressCell}
            onFocus={setFocusedCell}
          />
        ))}
      </div>
      {touchLockCells.map((cell) => (
        <span
          key={cell}
          aria-hidden="true"
          {...{ [TOUCH_LOCK_ATTRIBUTE]: cell }}
          className="absolute -translate-1/2 touch-none"
          style={getTouchLockStyle(board, cell)}
        />
      ))}
    </div>
  );
}
