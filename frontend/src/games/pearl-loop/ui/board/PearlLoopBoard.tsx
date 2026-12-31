import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";

import { BoardClearAnimation } from "@/components/BoardClearAnimation";
import { TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE } from "@/components/TutorialSpotlight";
import { findArrowKeyDirection } from "@/games/arrow-key-direction";
import { PEARL_LOOP_DISPLAY_NAME } from "@/games/pearl-loop/display-name";
import type { PearlLoopBoard as PearlLoopBoardState } from "@/games/pearl-loop/puzzle/board";
import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import {
  findPearlLoopEdgeBetween,
  getPearlLoopNeighborCell,
} from "@/games/pearl-loop/puzzle/grid";
import type { PearlLoopBoardStatus } from "@/games/pearl-loop/puzzle/rules";
import {
  getNextPearlLoopEdgeState,
  getTracedPearlLoopEdgeState,
  type PearlLoopCycleDirection,
  type PearlLoopInputMode,
} from "@/games/pearl-loop/puzzle/transitions";
import {
  BOARD_MARGIN,
  type BoardPoint,
  findNearestCell,
  findPressedEdge,
  getCellCenter,
  getEdgeCenter,
  INPUT_REACH,
  toBoardPoint,
} from "@/games/pearl-loop/ui/board/board-geometry";
import {
  canSwipeFrom,
  findSwipedCells,
  listReleasedCells,
  listTracedCells,
  SWIPE_DISTANCE_PX,
  TRACE_START_DISTANCE_PX,
} from "@/games/pearl-loop/ui/board/finger-trace";
import { PearlLoopCellReadout } from "@/games/pearl-loop/ui/board/PearlLoopBoard/PearlLoopCellReadout";
import {
  type PearlLoopBoardStage,
  type PearlLoopEdgePreview,
  PearlLoopFigure,
} from "@/games/pearl-loop/ui/board/PearlLoopBoard/PearlLoopFigure";
import { type EdgeTap, resolveTappedEdge } from "@/games/repeated-tap";

export type { PearlLoopBoardStage };

type PearlLoopBoardProps = {
  board: PearlLoopBoardState;
  edgeStates: PearlLoopEdgeStates;
  status: PearlLoopBoardStatus;
  stage: PearlLoopBoardStage;
  /** 渡さなければ、糸を引く側として、押すと変わる姿を先に見せる。 */
  inputMode?: PearlLoopInputMode;
  interactionDisabled: boolean;
  /** キーは辺の番号。マスの半分の大きさの正方形を、境目の真ん中に合わせて置く。 */
  edgeOverlays?: ReadonlyMap<number, ReactNode>;
  /** キーはマスの番号。マスの全体に重ねて置く。 */
  cellOverlays?: ReadonlyMap<number, ReactNode>;
  /** チュートリアルの覆いを、盤面の範囲に掛ける。 */
  spotlightArea?: boolean;
  onCycleEdge: (edge: number, direction: PearlLoopCycleDirection) => void;
  /** 境目から離れた、マスの真ん中を押した。盤面は変わらない。 */
  onPressCell?: () => void;
  onBeginStroke: (cell: number) => void;
  onMoveStroke: (cell: number) => void;
  onEndStroke: () => void;
  onClearAnimationComplete: () => void;
};

/** マスの一辺を 1 とした長さ。隣の真珠を囲む線を、枠で隠さない大きさにする。 */
const EDGE_OVERLAY_SIDE = 0.24;

type Press = {
  pointerId: number;
  clientX: number;
  clientY: number;
  /** なぞりとみなすまでは押した所。みなした後は、最後に見た指の位置。 */
  point: BoardPoint;
  /** 続けて押した2回目を同じ境目に向けた後の、離すと変わる境目。 */
  tappedEdge: number | null;
  /** なぞりとみなすまでは `null`。 */
  tracedCell: number | null;
};

/** 今のマウスの位置で操作を終えると変わる境目と、その操作。 */
type PointedEdge = { edge: number; gesture: "press" | "trace" };

function preventBrowserGesture(event: TouchEvent): void {
  event.preventDefault();
}

function toPercent(value: number, whole: number): string {
  return `${(value / whole) * 100}%`;
}

export function PearlLoopBoard({
  board,
  edgeStates,
  status,
  stage,
  inputMode = "thread",
  interactionDisabled,
  edgeOverlays,
  cellOverlays,
  spotlightArea = false,
  onCycleEdge,
  onPressCell,
  onBeginStroke,
  onMoveStroke,
  onEndStroke,
  onClearAnimationComplete,
}: PearlLoopBoardProps) {
  const inputRef = useRef<HTMLDivElement>(null);
  const pressRef = useRef<Press | null>(null);
  const previousTapRef = useRef<EdgeTap | null>(null);
  /** 最後に押した境目。マウスが一度離れるまでは、押した結果と紛れる予告を出さない。 */
  const tappedEdgeRef = useRef<number | null>(null);
  const [pointedEdge, setPointedEdge] = useState<PointedEdge | null>(null);
  const [focusedCell, setFocusedCell] = useState(0);
  const [keyboardFocused, setKeyboardFocused] = useState(false);
  const width = board.columns + BOARD_MARGIN * 2;
  const height = board.rows + BOARD_MARGIN * 2;
  const outsideReach = INPUT_REACH - BOARD_MARGIN;

  // 指をはじくように離すと、Chromium は触れた範囲の慣性スクロールとみなし、直後のタップを捨てる。
  // 待ったと演出を飛ばす操作が効かなくなるので、ブラウザに指の動きを渡さない。React の touchstart は取り消せない。
  useEffect(() => {
    const input = inputRef.current;
    input?.addEventListener("touchstart", preventBrowserGesture, {
      passive: false,
    });
    return () =>
      input?.removeEventListener("touchstart", preventBrowserGesture);
  }, []);

  function readPoint(event: ReactPointerEvent<HTMLDivElement>): BoardPoint {
    return toBoardPoint(
      board,
      event.currentTarget.getBoundingClientRect(),
      event.clientX,
      event.clientY,
    );
  }

  /** 押すと変わる姿を見せる。押したばかりの境目では、見せない。 */
  function showPress(edge: number | null) {
    if (edge !== null && edge === tappedEdgeRef.current) {
      return;
    }
    tappedEdgeRef.current = null;
    setPointedEdge(edge === null ? null : { edge, gesture: "press" });
  }

  function leaveEdge() {
    tappedEdgeRef.current = null;
    setPointedEdge(null);
  }

  function pressEdge(edge: number | null, direction: PearlLoopCycleDirection) {
    tappedEdgeRef.current = edge;
    setPointedEdge(null);
    if (edge === null) {
      onPressCell?.();
    } else {
      onCycleEdge(edge, direction);
    }
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (interactionDisabled || !event.isPrimary || pressRef.current !== null) {
      return;
    }
    const point = readPoint(event);
    const mouse = event.pointerType === "mouse";
    if (
      mouse &&
      (event.button === 2 || (event.button === 0 && event.ctrlKey))
    ) {
      pressEdge(findPressedEdge(board, point), "backward");
      return;
    }
    if (mouse && event.button !== 0) {
      return;
    }
    // マウスの選択やドラッグを始めない。
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const tap = {
      edge: findPressedEdge(board, point),
      clientX: event.clientX,
      clientY: event.clientY,
      timeStamp: event.timeStamp,
    };
    const tappedEdge = resolveTappedEdge(previousTapRef.current, tap);
    previousTapRef.current = { ...tap, edge: tappedEdge };
    if (mouse) {
      showPress(tappedEdge);
    }
    pressRef.current = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      point,
      tappedEdge,
      tracedCell: null,
    };
  }

  function hasMoved(
    press: Press,
    { clientX, clientY }: ReactPointerEvent<HTMLDivElement>,
    distance: number,
  ): boolean {
    return (
      Math.hypot(clientX - press.clientX, clientY - press.clientY) >= distance
    );
  }

  function hasSwiped(
    press: Press,
    event: ReactPointerEvent<HTMLDivElement>,
  ): boolean {
    return (
      canSwipeFrom(board, press.point) &&
      hasMoved(press, event, SWIPE_DISTANCE_PX)
    );
  }

  function showSwipe(from: BoardPoint, to: BoardPoint) {
    const cells = findSwipedCells(board, from, to);
    const edge = cells && findPearlLoopEdgeBetween(board, ...cells);
    tappedEdgeRef.current = null;
    setPointedEdge(edge === null ? null : { edge, gesture: "trace" });
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const mouse = event.pointerType === "mouse";
    const press = pressRef.current;
    if (press === null) {
      if (mouse) {
        showPress(findPressedEdge(board, readPoint(event)));
      }
      return;
    }
    if (press.pointerId !== event.pointerId) {
      return;
    }
    const point = readPoint(event);
    const current = press.tracedCell ?? findNearestCell(board, press.point);
    const cells =
      press.tracedCell !== null ||
      hasMoved(press, event, TRACE_START_DISTANCE_PX)
        ? listTracedCells(board, current, press.point, point)
        : [];
    if (press.tracedCell === null) {
      if (cells.length === 0) {
        // 指では、押している所が指に隠れるうえ、なぞり始めるたびに一瞬出るので、見せない。
        if (mouse && hasSwiped(press, event)) {
          showSwipe(press.point, point);
        } else if (mouse) {
          showPress(press.tappedEdge);
        }
        return;
      }
      leaveEdge();
      previousTapRef.current = null;
      onBeginStroke(current);
    }
    for (const cell of cells) {
      onMoveStroke(cell);
    }
    pressRef.current = {
      ...press,
      point,
      tracedCell: cells.at(-1) ?? current,
    };
  }

  function finishTrace(tracedCell: number, point: BoardPoint) {
    for (const cell of listReleasedCells(board, tracedCell, point)) {
      onMoveStroke(cell);
    }
    onEndStroke();
  }

  function finishSwipe(from: BoardPoint, to: BoardPoint) {
    leaveEdge();
    previousTapRef.current = null;
    const cells = findSwipedCells(board, from, to);
    if (cells === null) {
      return;
    }
    const [start, end] = cells;
    onBeginStroke(start);
    onMoveStroke(end);
    onEndStroke();
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    const press = pressRef.current;
    if (press?.pointerId !== event.pointerId) {
      return;
    }
    pressRef.current = null;
    if (press.tracedCell !== null) {
      finishTrace(press.tracedCell, readPoint(event));
      return;
    }
    if (interactionDisabled) {
      return;
    }
    if (hasSwiped(press, event)) {
      finishSwipe(press.point, readPoint(event));
    } else {
      pressEdge(press.tappedEdge, "forward");
    }
  }

  function handlePointerInterrupted(event: ReactPointerEvent<HTMLDivElement>) {
    const press = pressRef.current;
    if (press?.pointerId !== event.pointerId) {
      return;
    }
    pressRef.current = null;
    leaveEdge();
    if (press.tracedCell !== null) {
      onEndStroke();
    }
  }

  function getPreview(): PearlLoopEdgePreview | null {
    if (interactionDisabled || pointedEdge === null) {
      return null;
    }
    const { edge, gesture } = pointedEdge;
    const state = edgeStates[edge] ?? null;
    return {
      edge,
      state:
        gesture === "press"
          ? getNextPearlLoopEdgeState(state, "forward", inputMode)
          : getTracedPearlLoopEdgeState(state, inputMode),
    };
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const direction = findArrowKeyDirection(event.key);
    if (direction === null || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    event.preventDefault();
    const neighbor = getPearlLoopNeighborCell(board, focusedCell, direction);
    if (neighbor === null) {
      return;
    }
    if (!event.shiftKey) {
      event.currentTarget
        .querySelector<HTMLElement>(`[data-cell="${neighbor}"]`)
        ?.focus({ preventScroll: true });
      return;
    }
    const edge = findPearlLoopEdgeBetween(board, focusedCell, neighbor);
    if (!interactionDisabled && edge !== null) {
      onCycleEdge(edge, "forward");
    }
  }

  function renderOverlay(
    key: string,
    center: BoardPoint,
    side: number,
    overlay: ReactNode,
  ) {
    return (
      <span
        key={key}
        className="pointer-events-none absolute -translate-1/2 rounded-md"
        style={{
          left: toPercent(center.x + BOARD_MARGIN, width),
          top: toPercent(center.y + BOARD_MARGIN, height),
          width: toPercent(side, width),
          height: toPercent(side, height),
        }}
      >
        {overlay}
      </span>
    );
  }

  return (
    <div
      role="group"
      aria-label={`${PEARL_LOOP_DISPLAY_NAME}盤面 ${board.rows}行${board.columns}列`}
      {...(spotlightArea && { [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" })}
      className="relative size-full rounded-md"
      onKeyDown={handleKeyDown}
    >
      <BoardClearAnimation
        active={stage === "clearing"}
        onComplete={onClearAnimationComplete}
      >
        <PearlLoopFigure
          board={board}
          edgeStates={edgeStates}
          status={status}
          stage={stage}
          preview={getPreview()}
          focusedCell={
            keyboardFocused && stage !== "clearing" ? focusedCell : null
          }
        />
      </BoardClearAnimation>
      <PearlLoopCellReadout
        board={board}
        edgeStates={edgeStates}
        status={status}
        focusedCell={focusedCell}
        onFocusCell={(cell) => {
          setFocusedCell(cell);
          setKeyboardFocused(true);
        }}
        onBlurCell={() => setKeyboardFocused(false)}
      />
      <div
        ref={inputRef}
        data-board-input
        className="absolute touch-none select-none [-webkit-touch-callout:none]"
        style={{
          inset: `-${toPercent(outsideReach, height)} -${toPercent(outsideReach, width)}`,
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={leaveEdge}
        onPointerCancel={handlePointerInterrupted}
        onLostPointerCapture={handlePointerInterrupted}
        onContextMenu={(event) => event.preventDefault()}
      />
      {[...(cellOverlays ?? [])].map(([cell, overlay]) =>
        renderOverlay(`cell-${cell}`, getCellCenter(board, cell), 1, overlay),
      )}
      {[...(edgeOverlays ?? [])].map(([edge, overlay]) =>
        renderOverlay(
          `edge-${edge}`,
          getEdgeCenter(board, edge),
          EDGE_OVERLAY_SIDE,
          overlay,
        ),
      )}
    </div>
  );
}
