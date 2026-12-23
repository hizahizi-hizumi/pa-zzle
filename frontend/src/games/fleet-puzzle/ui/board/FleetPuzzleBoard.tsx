import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useRef,
  useState,
} from "react";

import { FLEET_PUZZLE_DISPLAY_NAME } from "@/games/fleet-puzzle/display-name";
import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
import type { FleetPuzzleLine } from "@/games/fleet-puzzle/puzzle/board";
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
import type { FleetPuzzleCompletion } from "@/games/fleet-puzzle/ui/board/fleet-puzzle-completion";
import {
  type FleetPuzzleArrowKeyMove,
  fleetPuzzleArrowKeys,
} from "@/games/fleet-puzzle/ui/board/keyboard-input";
import { seaColorStyle } from "@/games/fleet-puzzle/ui/sea-colors";

type FleetPuzzleBoardProps = {
  view: FleetPuzzleBoardView;
  operation?: FleetPuzzleOperation | null;
  interactionDisabled: boolean;
  /** 渡すと、霧も海図の線も無い完成した海として描く。 */
  completion?: FleetPuzzleCompletion | null;
  /** キーはマスの番号。 */
  cellOverlays?: ReadonlyMap<number, ReactNode>;
  clueOverlay?: { line: FleetPuzzleLine; overlay: ReactNode } | null;
  onTraceStroke: (stroke: FleetPuzzleStroke) => void;
  onEndStroke: (stroke: FleetPuzzleStroke) => void;
  onCancelStroke: () => void;
  onPressClue: (line: FleetPuzzleLine) => void;
};

type BoardGesture =
  | { kind: "stroke"; pointerId: number; straight: StraightStroke }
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

function isSameLine(left: FleetPuzzleLine, right: FleetPuzzleLine): boolean {
  return left.axis === right.axis && left.index === right.index;
}

export function FleetPuzzleBoard({
  view,
  operation = null,
  interactionDisabled,
  completion = null,
  cellOverlays,
  clueOverlay = null,
  onTraceStroke,
  onEndStroke,
  onCancelStroke,
  onPressClue,
}: FleetPuzzleBoardProps) {
  const { size, cells, lines } = view;
  const gridRef = useRef<HTMLDivElement>(null);
  useBoardMotion(gridRef, operation);
  const gestureRef = useRef<BoardGesture | null>(null);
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
    const boardWidth = size + CLUE_BAND_WIDTH;
    return {
      x:
        ((event.clientX - rect.left) / rect.width) * boardWidth -
        CLUE_BAND_WIDTH,
      y:
        ((event.clientY - rect.top) / rect.height) * boardWidth -
        CLUE_BAND_WIDTH,
    };
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>): void {
    const isMainButton = event.pointerType !== "mouse" || event.button === 0;
    const point = toBoardPoint(event);
    if (
      interactionDisabled ||
      !event.isPrimary ||
      !isMainButton ||
      point === null ||
      gestureRef.current !== null
    ) {
      return;
    }
    const target = findBoardTarget(size, point);
    if (target === null) {
      return;
    }

    // 押したマスのボタンへ focus を移さず、マウスの選択やドラッグも始めない。
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const { pointerId } = event;
    if (target.kind === "line") {
      gestureRef.current = { kind: "clue", pointerId, line: target.line };
      return;
    }
    const straight = startStraightStroke(target.cellIndex);
    gestureRef.current = { kind: "stroke", pointerId, straight };
    onTraceStroke(straight.stroke);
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

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>): void {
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
    const row = Math.min(
      size - 1,
      Math.max(-1, focusPosition.row + move.rowOffset),
    );
    const column = Math.min(
      size - 1,
      Math.max(-1, focusPosition.column + move.columnOffset),
    );
    // 左上の角には数字が無い。
    if (row === -1 && column === -1) {
      return;
    }
    gridRef.current
      ?.querySelector<HTMLButtonElement>(
        `[${positionAttribute}="${formatPosition({ row, column })}"] > button`,
      )
      ?.focus();
  }

  function isFocusable({ row, column }: FocusPosition): boolean {
    return row === focusPosition.row && column === focusPosition.column;
  }

  function pressCell(cellIndex: number): void {
    const press = createFleetPuzzlePress(cellIndex);
    onTraceStroke(press);
    onEndStroke(press);
  }

  function renderClue(line: FleetPuzzleLine) {
    const lineView = lines.find((candidate) =>
      isSameLine(candidate.line, line),
    );
    const position =
      line.axis === "row"
        ? { row: line.index, column: -1 }
        : { row: -1, column: line.index };
    return lineView ? (
      <div
        key={`${line.axis}:${line.index}`}
        className="grid"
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
    ) : null;
  }

  const lineIndices = Array.from({ length: size }, (_, index) => index);

  return (
    <div
      role="group"
      aria-label={`${FLEET_PUZZLE_DISPLAY_NAME}盤面`}
      // 数字の外側の余白でも数字を押せるよう、余白を盤面の要素に含める。
      className="relative size-full touch-none select-none p-3 [-webkit-touch-callout:none]"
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
          className="relative grid size-full"
          style={
            {
              gridTemplateColumns: `${CLUE_BAND_WIDTH}fr repeat(${size}, minmax(0, 1fr))`,
              gridTemplateRows: `${CLUE_BAND_WIDTH}fr repeat(${size}, minmax(0, 1fr))`,
              "--fleet-puzzle-cell-size": `calc(100cqw / ${size + CLUE_BAND_WIDTH})`,
            } as CSSProperties
          }
        >
          <div className="absolute inset-0 [grid-area:2/2/-1/-1]">
            <FleetPuzzleChart
              view={view}
              operation={operation}
              completion={completion}
            />
          </div>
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
                    className="grid"
                    {...{ [positionAttribute]: formatPosition(position) }}
                  >
                    <FleetPuzzleCell
                      row={row}
                      column={column}
                      view={cellView}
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
