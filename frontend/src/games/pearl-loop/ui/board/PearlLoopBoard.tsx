import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { PEARL_LOOP_DISPLAY_NAME } from "@/games/pearl-loop/display-name";
import type { PearlLoopBoard as PearlLoopBoardState } from "@/games/pearl-loop/puzzle/board";
import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import {
  findPearlLoopEdgeBetween,
  getPearlLoopNeighborCell,
  type PearlLoopDirection,
} from "@/games/pearl-loop/puzzle/grid";
import type { PearlLoopBoardStatus } from "@/games/pearl-loop/puzzle/rules";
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
  findSwipedCells,
  listReleasedCells,
  listTracedCells,
  TRACE_START_DISTANCE_PX,
} from "@/games/pearl-loop/ui/board/finger-trace";
import {
  createNecklaceGathering,
  playNecklaceClear,
} from "@/games/pearl-loop/ui/board/necklace-clear";
import { PearlLoopCellReadout } from "@/games/pearl-loop/ui/board/PearlLoopBoard/PearlLoopCellReadout";
import {
  PearlLoopFigure,
  type PearlLoopFigureStage,
} from "@/games/pearl-loop/ui/board/PearlLoopBoard/PearlLoopFigure";
import { necklaceColorStyle } from "@/games/pearl-loop/ui/necklace-colors";
import { cn } from "@/lib/utils";

/** `clearing` は、盤面の輪を首飾りの形へ動かすクリア演出の途中。 */
export type PearlLoopBoardStage = PearlLoopFigureStage | "clearing";

type PearlLoopBoardProps = {
  board: PearlLoopBoardState;
  edgeStates: PearlLoopEdgeStates;
  status: PearlLoopBoardStatus;
  stage: PearlLoopBoardStage;
  /** なぞっている途中で、離すと消える糸。 */
  erasingEdges?: readonly number[];
  /** 偽なら、輪の外に残った糸を揺らさずに見せる。 */
  animatesLooseThread?: boolean;
  /** 指のスクロールを止めるマス。渡さなければ盤面の全体で止める。 */
  scrollLockedCells?: readonly number[];
  interactionDisabled: boolean;
  /** キーは辺の番号。マスの半分の大きさの正方形を、境目の真ん中に合わせて置く。 */
  edgeOverlays?: ReadonlyMap<number, ReactNode>;
  onTapEdge: (edge: number) => void;
  onCycleEdge: (edge: number) => void;
  onBeginStroke: (cell: number) => void;
  onMoveStroke: (cell: number) => void;
  onEndStroke: () => void;
  onCancelStroke: () => void;
  onClearAnimationComplete: () => void;
};

/** マスの一辺を 1 とした長さ。 */
const EDGE_OVERLAY_SIDE = 0.5;

const directionByArrowKey: Readonly<
  Partial<Record<string, PearlLoopDirection>>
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
  /** なぞりとみなすまでは `null`。 */
  tracedCell: number | null;
};

const SCROLL_LOCK_ATTRIBUTE = "data-scroll-lock";

function preventBrowserGesture(event: TouchEvent): void {
  if (
    event.target instanceof Element &&
    event.target.hasAttribute(SCROLL_LOCK_ATTRIBUTE)
  ) {
    event.preventDefault();
  }
}

function toPercent(value: number, whole: number): string {
  return `${(value / whole) * 100}%`;
}

export function PearlLoopBoard({
  board,
  edgeStates,
  status,
  stage,
  erasingEdges = [],
  animatesLooseThread = true,
  scrollLockedCells,
  interactionDisabled,
  edgeOverlays,
  onTapEdge,
  onCycleEdge,
  onBeginStroke,
  onMoveStroke,
  onEndStroke,
  onCancelStroke,
  onClearAnimationComplete,
}: PearlLoopBoardProps) {
  const figureRef = useRef<SVGSVGElement>(null);
  const inputRef = useRef<HTMLDivElement>(null);
  const pressRef = useRef<Press | null>(null);
  const [hoveredEdge, setHoveredEdge] = useState<number | null>(null);
  const [focusedCell, setFocusedCell] = useState(0);
  const [keyboardFocused, setKeyboardFocused] = useState(false);
  const clearing = stage === "clearing";
  const width = board.columns + BOARD_MARGIN * 2;
  const height = board.rows + BOARD_MARGIN * 2;
  const outsideReach = INPUT_REACH - BOARD_MARGIN;

  // 首飾りの形に整え終えた姿を1コマも見せないよう、描く前に演出を始める。
  useLayoutEffect(() => {
    if (!clearing || figureRef.current === null) {
      return;
    }
    return playNecklaceClear(
      figureRef.current,
      createNecklaceGathering(board, edgeStates),
      onClearAnimationComplete,
    );
  }, [board, clearing, edgeStates, onClearAnimationComplete]);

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

  function tapAt(point: BoardPoint) {
    const edge = findPressedEdge(board, point);
    if (edge !== null) {
      onTapEdge(edge);
    }
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (interactionDisabled || !event.isPrimary || pressRef.current !== null) {
      return;
    }
    const point = readPoint(event);
    if (event.pointerType === "mouse" && event.button !== 0) {
      if (event.button === 2) {
        tapAt(point);
      }
      return;
    }
    // マウスの選択やドラッグを始めない。
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    pressRef.current = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      point,
      tracedCell: null,
    };
  }

  function hasMovedAway(
    press: Press,
    { clientX, clientY }: ReactPointerEvent<HTMLDivElement>,
  ): boolean {
    return (
      Math.hypot(clientX - press.clientX, clientY - press.clientY) >=
      TRACE_START_DISTANCE_PX
    );
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const press = pressRef.current;
    if (press === null) {
      if (event.pointerType === "mouse") {
        setHoveredEdge(findPressedEdge(board, readPoint(event)));
      }
      return;
    }
    if (press.pointerId !== event.pointerId) {
      return;
    }
    const point = readPoint(event);
    const current = press.tracedCell ?? findNearestCell(board, press.point);
    if (press.tracedCell === null && !hasMovedAway(press, event)) {
      return;
    }
    const cells = listTracedCells(board, current, press.point, point);
    if (press.tracedCell === null) {
      if (cells.length === 0) {
        return;
      }
      setHoveredEdge(null);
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
    if (hasMovedAway(press, event)) {
      finishSwipe(press.point, readPoint(event));
    } else {
      tapAt(press.point);
    }
  }

  function handlePointerInterrupted(event: ReactPointerEvent<HTMLDivElement>) {
    const press = pressRef.current;
    if (press?.pointerId !== event.pointerId) {
      return;
    }
    pressRef.current = null;
    if (press.tracedCell !== null) {
      onCancelStroke();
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
      onCycleEdge(edge);
    }
  }

  return (
    <div
      role="group"
      aria-label={`${PEARL_LOOP_DISPLAY_NAME}盤面 ${board.rows}行${board.columns}列`}
      className="relative size-full"
      style={necklaceColorStyle}
      onKeyDown={handleKeyDown}
    >
      <PearlLoopFigure
        ref={figureRef}
        board={board}
        edgeStates={edgeStates}
        status={status}
        erasingEdges={erasingEdges}
        stage={clearing ? "necklace" : stage}
        animatesLooseThread={animatesLooseThread}
        highlightedEdge={interactionDisabled ? null : hoveredEdge}
        focusedCell={keyboardFocused ? focusedCell : null}
      />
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
        {...(scrollLockedCells === undefined && {
          [SCROLL_LOCK_ATTRIBUTE]: "",
        })}
        className={cn(
          "absolute select-none [-webkit-touch-callout:none]",
          scrollLockedCells === undefined ? "touch-none" : "touch-pan-y",
        )}
        style={{
          inset: `-${toPercent(outsideReach, height)} -${toPercent(outsideReach, width)}`,
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => setHoveredEdge(null)}
        onPointerCancel={handlePointerInterrupted}
        onLostPointerCapture={handlePointerInterrupted}
        onContextMenu={(event) => event.preventDefault()}
      >
        {scrollLockedCells?.map(function renderScrollLock(cell) {
          const { x, y } = getCellCenter(board, cell);
          const reachWidth = board.columns + INPUT_REACH * 2;
          const reachHeight = board.rows + INPUT_REACH * 2;
          return (
            <span
              key={cell}
              {...{ [SCROLL_LOCK_ATTRIBUTE]: "" }}
              className="absolute -translate-1/2 touch-none"
              style={{
                left: toPercent(x + INPUT_REACH, reachWidth),
                top: toPercent(y + INPUT_REACH, reachHeight),
                width: toPercent(1, reachWidth),
                height: toPercent(1, reachHeight),
              }}
            />
          );
        })}
      </div>
      {[...(edgeOverlays ?? [])].map(function renderOverlay([edge, overlay]) {
        const center = getEdgeCenter(board, edge);
        const style: CSSProperties = {
          left: toPercent(center.x + BOARD_MARGIN, width),
          top: toPercent(center.y + BOARD_MARGIN, height),
          width: toPercent(EDGE_OVERLAY_SIDE, width),
          height: toPercent(EDGE_OVERLAY_SIDE, height),
        };
        return (
          <span
            key={edge}
            className="pointer-events-none absolute -translate-1/2"
            style={style}
          >
            {overlay}
          </span>
        );
      })}
    </div>
  );
}
