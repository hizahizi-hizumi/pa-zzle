import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { LOOP_PUZZLE_DISPLAY_NAME } from "@/games/loop-puzzle/display-name";
import type { LoopPuzzleBoard as LoopPuzzleBoardState } from "@/games/loop-puzzle/puzzle/board";
import {
  countLoopPuzzleLines,
  type LoopPuzzleEdgeStates,
} from "@/games/loop-puzzle/puzzle/edge-state";
import {
  findLoopPuzzleEdgeBetween,
  getLoopPuzzleNeighborDot,
  type LoopPuzzleDirection,
} from "@/games/loop-puzzle/puzzle/grid";
import type { LoopPuzzleBoardStatus } from "@/games/loop-puzzle/puzzle/rules";
import type { LoopPuzzleCycleDirection } from "@/games/loop-puzzle/puzzle/transitions";
import {
  BOARD_MARGIN,
  type BoardPoint,
  DOT_OVERLAY_SIDE,
  findNearestDot,
  findPressedEdge,
  getDotPoint,
  getEdgeCenter,
  INPUT_REACH,
  toBoardPoint,
} from "@/games/loop-puzzle/ui/board/board-geometry";
import {
  canSwipeFromDot,
  findSwipedDots,
  hasLeftDot,
  listDotsToward,
  listTracedDots,
  SWIPE_DISTANCE_PX,
  TRACE_RELEASE_ADVANCE,
  TRACE_START_DISTANCE_PX,
} from "@/games/loop-puzzle/ui/board/finger-trace";
import { LoopPuzzleFigure } from "@/games/loop-puzzle/ui/board/LoopPuzzleBoard/LoopPuzzleFigure";
import { LoopPuzzleReadout } from "@/games/loop-puzzle/ui/board/LoopPuzzleBoard/LoopPuzzleReadout";
import {
  type LoopClearPlayback,
  playLoopClear,
} from "@/games/loop-puzzle/ui/board/play-loop-clear";
import {
  type EdgeTap,
  resolveTappedEdge,
} from "@/games/loop-puzzle/ui/board/repeated-tap";
import { pinBoardColorStyle } from "@/games/loop-puzzle/ui/pin-board-colors";
import { WorldFigure } from "@/games/loop-puzzle/ui/prototype/WorldFigure";
import { usePrototypeWorld } from "@/games/loop-puzzle/ui/prototype/world-store";
import { cn } from "@/lib/utils";

type LoopPuzzleBoardProps = {
  board: LoopPuzzleBoardState;
  edgeStates: LoopPuzzleEdgeStates;
  status: LoopPuzzleBoardStatus;
  solved: boolean;
  clearing: boolean;
  interactionDisabled: boolean;
  /** 最後に変えた辺。クリアの光は、この辺から輪を1周する。渡さなければ、最上段の左の点から始める。 */
  lastChangedEdge?: number | null;
  /** キーは辺の番号。隣の辺と重ならない大きさの正方形を、辺の中央に合わせて置く。 */
  edgeOverlays?: ReadonlyMap<number, ReactNode>;
  /** キーは点の番号。点の中央に合わせて置く。 */
  dotOverlays?: ReadonlyMap<number, ReactNode>;
  /** 渡すと、盤面の全体ではなく、この点のまわりから触れたときだけ、指で画面を送るのを止める。 */
  touchLockDots?: readonly number[];
  onCycleEdge: (edge: number, direction: LoopPuzzleCycleDirection) => void;
  onBeginStroke: (dot: number) => void;
  onMoveStroke: (dot: number) => void;
  onEndStroke: () => void;
  onClearAnimationComplete: () => void;
};

/** 点の間隔を 1 とした長さ。 */
const EDGE_OVERLAY_SIDE = 0.5;

const TOUCH_TARGET_MIN_PX = 44;

const directionByArrowKey: Readonly<
  Partial<Record<string, LoopPuzzleDirection>>
> = {
  ArrowUp: "up",
  ArrowRight: "right",
  ArrowDown: "down",
  ArrowLeft: "left",
};

type Press = {
  pointerId: number;
  clientX: number;
  clientY: number;
  /** なぞりとみなすまでは押した所。みなした後は、最後に見た指の位置。 */
  point: BoardPoint;
  startDot: number;
  /** 続けて押した2回目を同じ辺に向けた後の、離すと変わる辺。 */
  tappedEdge: number | null;
  /** なぞりとみなすまでは `null`。 */
  tracedDot: number | null;
};

function toPercent(value: number, whole: number): string {
  return `${(value / whole) * 100}%`;
}

export function LoopPuzzleBoard({
  board,
  edgeStates,
  status,
  solved,
  clearing,
  interactionDisabled,
  lastChangedEdge = null,
  edgeOverlays,
  dotOverlays,
  touchLockDots,
  onCycleEdge,
  onBeginStroke,
  onMoveStroke,
  onEndStroke,
  onClearAnimationComplete,
}: LoopPuzzleBoardProps) {
  const world = usePrototypeWorld();
  const figureRef = useRef<SVGSVGElement>(null);
  const pressRef = useRef<Press | null>(null);
  const previousTapRef = useRef<EdgeTap | null>(null);
  const clearPlaybackRef = useRef<LoopClearPlayback | null>(null);
  const [highlightedEdge, setHighlightedEdge] = useState<number | null>(null);
  const [focusedDot, setFocusedDot] = useState(0);
  const [keyboardFocused, setKeyboardFocused] = useState(false);
  const width = board.columns + BOARD_MARGIN * 2;
  const height = board.rows + BOARD_MARGIN * 2;
  const outsideReach = INPUT_REACH - BOARD_MARGIN;

  // 光が通る前の、完成した盤面を1コマも見せないよう、描く前に演出を始める。
  useLayoutEffect(() => {
    if (!clearing) {
      return;
    }
    const playback = playLoopClear(
      figureRef.current,
      countLoopPuzzleLines(edgeStates),
      onClearAnimationComplete,
    );
    clearPlaybackRef.current = playback;
    return () => {
      clearPlaybackRef.current = null;
      playback.cancel();
    };
  }, [clearing, edgeStates, onClearAnimationComplete]);

  function readPoint(event: ReactPointerEvent<HTMLDivElement>): BoardPoint {
    return toBoardPoint(
      board,
      event.currentTarget.getBoundingClientRect(),
      event.clientX,
      event.clientY,
    );
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    clearPlaybackRef.current?.skip();
    if (interactionDisabled || !event.isPrimary || pressRef.current !== null) {
      return;
    }
    const point = readPoint(event);
    const mouse = event.pointerType === "mouse";
    if (
      mouse &&
      (event.button === 2 || (event.button === 0 && event.ctrlKey))
    ) {
      const edge = findPressedEdge(board, point);
      if (edge !== null) {
        onCycleEdge(edge, "backward");
      }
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
    setHighlightedEdge(tappedEdge);
    pressRef.current = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      point,
      startDot: findNearestDot(board, point),
      tappedEdge,
      tracedDot: null,
    };
  }

  function hasStartedTrace(
    press: Press,
    point: BoardPoint,
    { clientX, clientY }: ReactPointerEvent<HTMLDivElement>,
  ): boolean {
    return (
      hasLeftDot(board, press.startDot, point) &&
      Math.hypot(clientX - press.clientX, clientY - press.clientY) >=
        TRACE_START_DISTANCE_PX
    );
  }

  function hasSwiped(
    press: Press,
    { clientX, clientY }: ReactPointerEvent<HTMLDivElement>,
  ): boolean {
    return (
      canSwipeFromDot(board, press.startDot, press.point) &&
      Math.hypot(clientX - press.clientX, clientY - press.clientY) >=
        SWIPE_DISTANCE_PX
    );
  }

  function finishSwipe(press: Press, point: BoardPoint) {
    previousTapRef.current = null;
    const dots = findSwipedDots(board, press.point, point);
    if (dots === null) {
      return;
    }
    const [start, end] = dots;
    onBeginStroke(start);
    onMoveStroke(end);
    onEndStroke();
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const press = pressRef.current;
    if (press === null) {
      if (event.pointerType === "mouse" && !interactionDisabled) {
        setHighlightedEdge(findPressedEdge(board, readPoint(event)));
      }
      return;
    }
    if (press.pointerId !== event.pointerId) {
      return;
    }
    const point = readPoint(event);
    if (press.tracedDot === null) {
      if (!hasStartedTrace(press, point, event)) {
        if (hasSwiped(press, event)) {
          const dots = findSwipedDots(board, press.point, point);
          setHighlightedEdge(dots && findLoopPuzzleEdgeBetween(board, ...dots));
        } else {
          setHighlightedEdge(press.tappedEdge);
        }
        return;
      }
      setHighlightedEdge(null);
      previousTapRef.current = null;
      onBeginStroke(press.startDot);
    }
    const current = press.tracedDot ?? press.startDot;
    const dots = listTracedDots(board, current, press.point, point);
    for (const dot of dots) {
      onMoveStroke(dot);
    }
    pressRef.current = {
      ...press,
      point,
      tracedDot: dots.at(-1) ?? current,
    };
  }

  function finishTrace(press: Press) {
    if (press.tracedDot === null) {
      return;
    }
    for (const dot of listDotsToward(
      board,
      press.tracedDot,
      press.point,
      TRACE_RELEASE_ADVANCE,
    )) {
      onMoveStroke(dot);
    }
    onEndStroke();
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    const press = pressRef.current;
    if (press?.pointerId !== event.pointerId) {
      return;
    }
    pressRef.current = null;
    if (press.tracedDot !== null) {
      finishTrace({ ...press, point: readPoint(event) });
      return;
    }
    if (event.pointerType !== "mouse") {
      setHighlightedEdge(null);
    }
    if (interactionDisabled) {
      return;
    }
    if (hasSwiped(press, event)) {
      finishSwipe(press, readPoint(event));
    } else if (press.tappedEdge !== null) {
      onCycleEdge(press.tappedEdge, "forward");
    }
  }

  function handlePointerInterrupted(event: ReactPointerEvent<HTMLDivElement>) {
    if (pressRef.current?.pointerId !== event.pointerId) {
      return;
    }
    const interrupted = pressRef.current;
    pressRef.current = null;
    setHighlightedEdge(null);
    if (interrupted.tracedDot !== null) {
      onEndStroke();
    }
  }

  function handlePointerLeave() {
    if (pressRef.current === null) {
      setHighlightedEdge(null);
    }
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const direction = directionByArrowKey[event.key];
    if (
      direction === undefined ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    ) {
      return;
    }
    event.preventDefault();
    const neighbor = getLoopPuzzleNeighborDot(board, focusedDot, direction);
    if (neighbor === null) {
      return;
    }
    if (!event.shiftKey) {
      setFocusedDot(neighbor);
      event.currentTarget
        .querySelector<HTMLElement>(`[data-dot="${neighbor}"]`)
        ?.focus({ preventScroll: true });
      return;
    }
    const edge = findLoopPuzzleEdgeBetween(board, focusedDot, neighbor);
    if (!interactionDisabled && edge !== null) {
      onCycleEdge(edge, "forward");
    }
  }

  function renderTouchLock(dot: number) {
    const { x, y } = getDotPoint(board, dot);
    return (
      <span
        key={dot}
        data-touch-lock-dot={dot}
        className="absolute -translate-1/2 touch-none"
        style={{
          left: toPercent(x + INPUT_REACH, board.columns + INPUT_REACH * 2),
          top: toPercent(y + INPUT_REACH, board.rows + INPUT_REACH * 2),
          width: TOUCH_TARGET_MIN_PX,
          height: TOUCH_TARGET_MIN_PX,
        }}
      />
    );
  }

  function renderOverlay(
    key: string,
    center: BoardPoint,
    side: number,
    overlay: ReactNode,
  ) {
    const style: CSSProperties = {
      left: toPercent(center.x + BOARD_MARGIN, width),
      top: toPercent(center.y + BOARD_MARGIN, height),
      width: toPercent(side, width),
      height: toPercent(side, height),
    };
    return (
      <span
        key={key}
        className="pointer-events-none absolute -translate-1/2"
        style={style}
      >
        {overlay}
      </span>
    );
  }

  return (
    <div
      role="group"
      aria-label={`${LOOP_PUZZLE_DISPLAY_NAME}盤面 ${board.rows}行${board.columns}列`}
      data-completed={solved || undefined}
      className="relative size-full"
      style={pinBoardColorStyle}
      onKeyDown={handleKeyDown}
    >
      {world === "current" ? (
        <LoopPuzzleFigure
          ref={figureRef}
          board={board}
          edgeStates={edgeStates}
          status={status}
          solved={solved}
          highlightedEdge={interactionDisabled ? null : highlightedEdge}
          focusedDot={keyboardFocused && !solved ? focusedDot : null}
          lastChangedEdge={lastChangedEdge}
        />
      ) : (
        <WorldFigure
          world={world}
          ref={figureRef}
          board={board}
          edgeStates={edgeStates}
          status={status}
          solved={solved}
          highlightedEdge={interactionDisabled ? null : highlightedEdge}
          focusedDot={keyboardFocused && !solved ? focusedDot : null}
          lastChangedEdge={lastChangedEdge}
        />
      )}
      <LoopPuzzleReadout
        board={board}
        edgeStates={edgeStates}
        focusedDot={focusedDot}
        onFocusDot={(dot) => {
          setFocusedDot(dot);
          setKeyboardFocused(true);
        }}
        onBlurDot={() => setKeyboardFocused(false)}
      />
      <div
        data-board-input
        className={cn(
          "absolute select-none [-webkit-touch-callout:none]",
          touchLockDots === undefined && "touch-none",
        )}
        style={{
          inset: `-${toPercent(outsideReach, height)} -${toPercent(outsideReach, width)}`,
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onPointerCancel={handlePointerInterrupted}
        onLostPointerCapture={handlePointerInterrupted}
        onContextMenu={(event) => event.preventDefault()}
      >
        {touchLockDots?.map(renderTouchLock)}
      </div>
      {[...(edgeOverlays ?? [])].map(([edge, overlay]) =>
        renderOverlay(
          `edge-${edge}`,
          getEdgeCenter(board, edge),
          EDGE_OVERLAY_SIDE,
          overlay,
        ),
      )}
      {[...(dotOverlays ?? [])].map(([dot, overlay]) =>
        renderOverlay(
          `dot-${dot}`,
          getDotPoint(board, dot),
          DOT_OVERLAY_SIDE,
          overlay,
        ),
      )}
    </div>
  );
}
