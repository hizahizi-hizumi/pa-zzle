import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";

import { playPartStyles } from "@/components/play-part-styles";
import { FLEET_PUZZLE_DISPLAY_NAME } from "@/games/fleet-puzzle/display-name";
import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
import type {
  FleetPuzzleLine,
  FleetPuzzlePlacedMark,
} from "@/games/fleet-puzzle/puzzle/board";
import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import {
  createFleetPuzzlePress,
  type FleetPuzzleStroke,
} from "@/games/fleet-puzzle/puzzle/transitions";
import {
  type BoardPoint,
  CLUE_BAND_WIDTH,
  extendStraightStroke,
  findBoardTarget,
  type StraightStroke,
  startStraightStroke,
} from "@/games/fleet-puzzle/ui/board/board-geometry";
import { FleetPuzzleCell } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/FleetPuzzleCell";
import { FleetPuzzleChart } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/FleetPuzzleChart";
import { FleetPuzzleClue } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/FleetPuzzleClue";
import { useBoardMotion } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/use-board-motion";
import {
  type FleetPuzzleArrowKeyMove,
  fleetPuzzleArrowKeys,
} from "@/games/fleet-puzzle/ui/board/keyboard-input";
import { seaColorStyle } from "@/games/fleet-puzzle/ui/sea-colors";
import { cn } from "@/lib/utils";

type FleetPuzzleBoardProps = {
  view: FleetPuzzleBoardView;
  operation?: FleetPuzzleOperation | null;
  /** 右クリックでは、これによらず海を置く。 */
  selectedMark: FleetPuzzlePlacedMark;
  interactionDisabled: boolean;
  /** 数字もマスの線も無い、船とひと続きの海だけの姿で描く。 */
  completed?: boolean;
  /** 完成した姿でも、数字を残す。何に合わせて解くかを伝えるゴールの図で使う。 */
  cluesKept?: boolean;
  /** キーはマスの番号。 */
  cellOverlays?: ReadonlyMap<number, ReactNode>;
  clueOverlay?: { line: FleetPuzzleLine; overlay: ReactNode } | null;
  clueBandHidden?: boolean;
  /** 渡すと、指のスクロールをこのマスの上でだけ止める。ほかのマスは、押して離したときに受ける。 */
  touchTraceCells?: readonly number[];
  /** 変わると、途中のなぞりを終わりにする。 */
  boardRevision?: string;
  onTraceStroke: (stroke: FleetPuzzleStroke) => void;
  onEndStroke: (stroke: FleetPuzzleStroke) => void;
  onCancelStroke: () => void;
  onPressClue: (line: FleetPuzzleLine) => void;
};

type BoardGesture =
  | { kind: "stroke"; pointerId: number; straight: StraightStroke }
  | { kind: "press"; pointerId: number; cellIndex: number }
  | { kind: "clue"; pointerId: number; line: FleetPuzzleLine };

/** 数字の帯は -1 の行・列とする。 */
type FocusPosition = { row: number; column: number };

const offsetByArrowKey: ReadonlyMap<string, FleetPuzzleArrowKeyMove> = new Map(
  fleetPuzzleArrowKeys.map((move) => [move.key, move]),
);

const positionAttribute = "data-board-position";

function formatPosition({ row, column }: FocusPosition): string {
  return `${row},${column}`;
}

function getCluePosition({ axis, index }: FleetPuzzleLine): FocusPosition {
  return axis === "row"
    ? { row: index, column: -1 }
    : { row: -1, column: index };
}

function isSameLine(left: FleetPuzzleLine, right: FleetPuzzleLine): boolean {
  return left.axis === right.axis && left.index === right.index;
}

export function FleetPuzzleBoard({
  view,
  operation = null,
  selectedMark,
  interactionDisabled,
  completed = false,
  cluesKept = false,
  cellOverlays,
  clueOverlay = null,
  clueBandHidden = false,
  touchTraceCells,
  boardRevision,
  onTraceStroke,
  onEndStroke,
  onCancelStroke,
  onPressClue,
}: FleetPuzzleBoardProps) {
  const { size, cells, lines } = view;
  const clueBandWidth = clueBandHidden ? 0 : CLUE_BAND_WIDTH;
  const gridRef = useRef<HTMLDivElement>(null);
  const [focusedByMouse, setFocusedByMouse] = useState(false);
  useBoardMotion(gridRef, operation);
  const gestureRef = useRef<BoardGesture | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: 盤面が替わったことだけを受けるので、値は使わない。
  useEffect(() => {
    if (gestureRef.current?.kind === "stroke") {
      gestureRef.current = null;
    }
  }, [boardRevision]);
  const onTraceStrokeRef = useRef(onTraceStroke);
  useEffect(() => {
    onTraceStrokeRef.current = onTraceStroke;
  }, [onTraceStroke]);
  const [focusPosition, setFocusPosition] = useState<FocusPosition>({
    row: 0,
    column: 0,
  });

  function toBoardPoint(
    event: ReactPointerEvent<HTMLDivElement>,
  ): BoardPoint | null {
    const rect = gridRef.current?.getBoundingClientRect();
    if (!rect) {
      return null;
    }
    const boardWidth = size + clueBandWidth;
    return {
      x:
        ((event.clientX - rect.left) / rect.width) * boardWidth - clueBandWidth,
      y:
        ((event.clientY - rect.top) / rect.height) * boardWidth - clueBandWidth,
    };
  }

  /**
   * 両手で交互に押すと、前の指が離れる前に次の指が触れる。
   * まだなぞっていない前の押しは、そこで離したものとして決める。なぞっている途中なら決めずに `false` を返す。
   */
  function commitHeldPress(gesture: BoardGesture): boolean {
    if (
      gesture.kind === "press" ||
      (gesture.kind === "stroke" &&
        gesture.straight.stroke.firstNeighborIndex !== null)
    ) {
      return false;
    }
    gestureRef.current = null;
    // 次の指の操作を、前の押しを済ませた盤面に対して行う。
    flushSync(() => {
      if (gesture.kind === "stroke") {
        onEndStroke(gesture.straight.stroke);
      } else {
        onPressClue(gesture.line);
      }
    });
    return true;
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>): void {
    const isSecondaryPress =
      event.pointerType === "mouse" && event.button === 2;
    const isMainPress = event.pointerType !== "mouse" || event.button === 0;
    const point = toBoardPoint(event);
    if (
      interactionDisabled ||
      (!isMainPress && !isSecondaryPress) ||
      point === null ||
      event.pointerId === gestureRef.current?.pointerId
    ) {
      return;
    }
    const target = findBoardTarget(size, point);
    if (
      target === null ||
      (target.kind === "line" && isSecondaryPress) ||
      (gestureRef.current !== null && !commitHeldPress(gestureRef.current))
    ) {
      return;
    }
    if (
      target.kind === "cell" &&
      event.pointerType === "touch" &&
      touchTraceCells !== undefined &&
      !touchTraceCells.includes(target.cellIndex)
    ) {
      gestureRef.current = {
        kind: "press",
        pointerId: event.pointerId,
        cellIndex: target.cellIndex,
      };
      return;
    }

    // マウスの選択やドラッグを始めない。focus も移らなくなるので、押した所からキーで続けられるよう、自分で移す。
    event.preventDefault();
    if (event.pointerType === "mouse") {
      setFocusedByMouse(true);
      focusButton(
        target.kind === "line"
          ? getCluePosition(target.line)
          : {
              row: Math.floor(target.cellIndex / size),
              column: target.cellIndex % size,
            },
      );
    }
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const { pointerId } = event;
    if (target.kind === "line") {
      gestureRef.current = { kind: "clue", pointerId, line: target.line };
      return;
    }
    const straight = startStraightStroke(
      target.cellIndex,
      isSecondaryPress ? "water" : selectedMark,
    );
    gestureRef.current = { kind: "stroke", pointerId, straight };
    onTraceStrokeRef.current(straight.stroke);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>): void {
    const gesture = gestureRef.current;
    const point = toBoardPoint(event);
    if (
      gesture?.kind !== "stroke" ||
      gesture.pointerId !== event.pointerId ||
      point === null
    ) {
      return;
    }
    const straight = extendStraightStroke(size, gesture.straight, point);
    gestureRef.current = { ...gesture, straight };
    const { stroke } = straight;
    if (
      stroke.cellIndices.at(-1) !== gesture.straight.stroke.cellIndices.at(-1)
    ) {
      onTraceStroke(stroke);
    }
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>): void {
    const gesture = gestureRef.current;
    if (gesture?.pointerId !== event.pointerId) {
      return;
    }
    gestureRef.current = null;
    if (gesture.kind === "stroke") {
      onEndStroke(gesture.straight.stroke);
      return;
    }
    const point = toBoardPoint(event);
    const target = point && findBoardTarget(size, point);
    if (gesture.kind === "press") {
      if (target?.kind === "cell" && target.cellIndex === gesture.cellIndex) {
        pressCell(gesture.cellIndex);
      }
      return;
    }
    if (target?.kind === "line" && isSameLine(target.line, gesture.line)) {
      onPressClue(gesture.line);
    }
  }

  function handlePointerCancel(event: ReactPointerEvent<HTMLDivElement>): void {
    const gesture = gestureRef.current;
    if (gesture?.pointerId !== event.pointerId) {
      return;
    }
    gestureRef.current = null;
    if (gesture.kind === "stroke") {
      onCancelStroke();
    }
  }

  function focusButton(position: FocusPosition): void {
    gridRef.current
      ?.querySelector<HTMLButtonElement>(
        `[${positionAttribute}="${formatPosition(position)}"] > button`,
      )
      ?.focus({ preventScroll: true });
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>): void {
    setFocusedByMouse(false);
    const move = offsetByArrowKey.get(event.key);
    if (
      interactionDisabled ||
      move === undefined ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return;
    }
    event.preventDefault();
    const firstPosition = clueBandHidden ? 0 : -1;
    const row = Math.min(
      size - 1,
      Math.max(firstPosition, focusPosition.row + move.rowOffset),
    );
    const column = Math.min(
      size - 1,
      Math.max(firstPosition, focusPosition.column + move.columnOffset),
    );
    // 左上の角には数字が無い。
    if (row === -1 && column === -1) {
      return;
    }
    focusButton({ row, column });
  }

  function isFocusable({ row, column }: FocusPosition): boolean {
    return row === focusPosition.row && column === focusPosition.column;
  }

  function pressCell(cellIndex: number): void {
    const press = createFleetPuzzlePress(cellIndex, selectedMark);
    onTraceStroke(press);
    onEndStroke(press);
  }

  function renderClue(line: FleetPuzzleLine) {
    const lineView = lines.find((candidate) =>
      isSameLine(candidate.line, line),
    );
    const position = getCluePosition(line);
    return lineView && !clueBandHidden ? (
      <div
        key={`${line.axis}:${line.index}`}
        data-clear="vanish"
        className={cn("grid", completed && !cluesKept && "opacity-0")}
        {...{ [positionAttribute]: formatPosition(position) }}
      >
        <FleetPuzzleClue
          view={lineView}
          disabled={interactionDisabled}
          focusable={isFocusable(position)}
          overlay={
            clueOverlay && isSameLine(clueOverlay.line, line)
              ? clueOverlay.overlay
              : null
          }
          onPress={() => onPressClue(line)}
          onFocus={() => setFocusPosition(position)}
        />
      </div>
    ) : (
      <span key={`${line.axis}:${line.index}`} />
    );
  }

  const lineIndices = Array.from({ length: size }, (_, index) => index);

  return (
    <div
      role="group"
      aria-label={`${FLEET_PUZZLE_DISPLAY_NAME}盤面`}
      // 数字の外側の余白でも数字を押せるよう、余白を盤面の要素に含める。
      className={cn(
        "relative size-full select-none p-(--fleet-puzzle-board-margin,--spacing(3)) [-webkit-touch-callout:none]",
        touchTraceCells === undefined && "touch-none",
      )}
      style={seaColorStyle}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onLostPointerCapture={handlePointerCancel}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={handleKeyDown}
    >
      <div className="size-full [container-type:inline-size]">
        <div
          ref={gridRef}
          data-focused-by-mouse={focusedByMouse || undefined}
          className="relative grid size-full"
          style={
            {
              gridTemplateColumns: `${clueBandWidth}fr repeat(${size}, minmax(0, 1fr))`,
              gridTemplateRows: `${clueBandWidth}fr repeat(${size}, minmax(0, 1fr))`,
              "--fleet-puzzle-cell-size": `calc(100cqw / ${size + clueBandWidth})`,
            } as CSSProperties
          }
        >
          <div className="absolute inset-0 [grid-area:2/2/-1/-1]">
            <FleetPuzzleChart
              view={view}
              operation={operation}
              completed={completed}
            />
          </div>
          <div
            className={cn(
              "pointer-events-none absolute inset-0 [grid-area:2/2/-1/-1]",
              playPartStyles.boardEdge,
            )}
          />
          <span />
          {lineIndices.map((index) => renderClue({ axis: "column", index }))}
          {lineIndices.flatMap((row) => [
            renderClue({ axis: "row", index: row }),
            ...cells
              .slice(row * size, (row + 1) * size)
              .map(function renderCell(cellView, column) {
                const cellIndex = row * size + column;
                const position = { row, column };
                return (
                  <div
                    key={cellIndex}
                    className={cn(
                      "grid",
                      touchTraceCells?.includes(cellIndex) && "touch-none",
                    )}
                    {...{ [positionAttribute]: formatPosition(position) }}
                  >
                    <FleetPuzzleCell
                      row={row}
                      column={column}
                      view={cellView}
                      completed={completed}
                      disabled={interactionDisabled}
                      focusable={isFocusable(position)}
                      overlay={cellOverlays?.get(cellIndex)}
                      onPress={() => pressCell(cellIndex)}
                      onFocus={() => setFocusPosition(position)}
                    />
                  </div>
                );
              }),
          ])}
        </div>
      </div>
    </div>
  );
}
