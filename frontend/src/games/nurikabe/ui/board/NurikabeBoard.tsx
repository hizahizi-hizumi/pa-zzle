import {
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { NURIKABE_DISPLAY_NAME } from "@/games/nurikabe/display-name";
import type { NurikabeOperation } from "@/games/nurikabe/play/use-nurikabe-play";
import { getNurikabeCellPosition } from "@/games/nurikabe/puzzle/board";
import type { NurikabeCycleDirection } from "@/games/nurikabe/puzzle/transitions";
import type { NurikabeCellView } from "@/games/nurikabe/session/session";
import { animateClueRejection } from "@/games/nurikabe/ui/board/animate-clue-rejection";
import { listSeaWaveSteps } from "@/games/nurikabe/ui/board/clear/sea-wave";
import {
  CELL_ATTRIBUTE,
  CLUE_ATTRIBUTE,
  NurikabeCell,
} from "@/games/nurikabe/ui/board/NurikabeBoard/NurikabeCell";
import {
  type BoardPoint,
  findCellAt,
  listEnteredCells,
} from "@/games/nurikabe/ui/board/pointer-cells";
import { nurikabeSceneColorClassName } from "@/games/nurikabe/ui/nurikabe-scene-colors";
import { cn } from "@/lib/utils";

type NurikabeBoardProps = {
  width: number;
  height: number;
  cells: readonly NurikabeCellView[];
  operation: NurikabeOperation | null;
  /** 解き終えた盤面か。海を、水が満ちた色で描く。 */
  solved: boolean;
  interactionDisabled: boolean;
  onStartStroke: (cellIndex: number, direction: NurikabeCycleDirection) => void;
  /** なぞって入ったマスを、入った順に渡す。1回の指の動きで入ったマスをまとめて渡す。 */
  onExtendStroke: (cellIndices: readonly number[]) => void;
  onEndStroke: () => void;
};

type PointerStroke = {
  pointerId: number;
  point: BoardPoint;
  /** 指が今いるとみなすマス。 */
  cell: number;
};

const arrowKeyOffsets: Readonly<Record<string, BoardPoint>> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

/** マウスの主ボタンは巡らせ、右ボタンは逆に巡らせる。指とペンは押せば巡らせる。 */
function findStrokeDirection(
  event: ReactPointerEvent<HTMLElement>,
): NurikabeCycleDirection | null {
  if (event.pointerType !== "mouse" || event.button === 0) {
    return "forward";
  }
  return event.button === 2 ? "backward" : null;
}

/**
 * 盤面は Pointer Events だけで受け、押してから離すまでを1回のなぞりとして渡す。
 * スクロール・ダブルタップの拡大・長押しのメニューに指を奪わせない。
 * マスのボタンはキーボードと支援技術から押す受け口で、Tab の止まり先を1つにし、矢印キーでマスの間を移る。
 */
export function NurikabeBoard({
  width,
  height,
  cells,
  operation,
  solved,
  interactionDisabled,
  onStartStroke,
  onExtendStroke,
  onEndStroke,
}: NurikabeBoardProps) {
  const boardRef = useRef<HTMLDivElement>(null);
  const strokeRef = useRef<PointerStroke | null>(null);
  const [focusableCell, setFocusableCell] = useState(0);
  const size = { width, height };
  const clearWaveSteps = solved
    ? listSeaWaveSteps(
        width,
        height,
        cells.map(({ cell }) => cell),
        operation?.type === "painted" ? operation.cellIndex : null,
      )
    : [];

  useLayoutEffect(() => {
    if (operation?.type === "rejected") {
      animateClueRejection(
        boardRef.current?.querySelector(
          `[${CELL_ATTRIBUTE}="${operation.cellIndex}"] [${CLUE_ATTRIBUTE}]`,
        ) ?? null,
      );
    }
  }, [operation]);

  function toBoardPoint(event: ReactPointerEvent<HTMLElement>): BoardPoint {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * width,
      y: ((event.clientY - rect.top) / rect.height) * height,
    };
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    const direction = findStrokeDirection(event);
    if (
      interactionDisabled ||
      !event.isPrimary ||
      direction === null ||
      strokeRef.current
    ) {
      return;
    }
    const point = toBoardPoint(event);
    const cell = findCellAt(size, point);
    if (cell === null) {
      return;
    }
    // 押したマスのボタンへ focus を移さず、マウスの選択やドラッグも始めない。
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    strokeRef.current = { pointerId: event.pointerId, point, cell };
    onStartStroke(cell, direction);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const stroke = strokeRef.current;
    if (stroke === null || stroke.pointerId !== event.pointerId) {
      return;
    }
    const point = toBoardPoint(event);
    const { enteredCells, cell } = listEnteredCells(
      size,
      stroke.point,
      point,
      stroke.cell,
    );
    strokeRef.current = { ...stroke, point, cell };
    if (enteredCells.length > 0) {
      onExtendStroke(enteredCells);
    }
  }

  function handlePointerEnd(event: ReactPointerEvent<HTMLDivElement>) {
    if (strokeRef.current?.pointerId !== event.pointerId) {
      return;
    }
    strokeRef.current = null;
    onEndStroke();
  }

  function pressCell(cellIndex: number) {
    onStartStroke(cellIndex, "forward");
    onEndStroke();
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const offset = arrowKeyOffsets[event.key];
    if (
      interactionDisabled ||
      offset === undefined ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return;
    }
    event.preventDefault();
    const { row, column } = getNurikabeCellPosition(width, focusableCell);
    const nextRow = Math.min(height - 1, Math.max(0, row + offset.y));
    const nextColumn = Math.min(width - 1, Math.max(0, column + offset.x));
    const nextCell = nextRow * width + nextColumn;
    setFocusableCell(nextCell);
    boardRef.current
      ?.querySelector<HTMLButtonElement>(`[${CELL_ATTRIBUTE}="${nextCell}"]`)
      ?.focus();
  }

  return (
    <div
      className={cn(
        "size-full [container-type:inline-size]",
        nurikabeSceneColorClassName,
      )}
    >
      <div
        ref={boardRef}
        role="group"
        aria-label={`${NURIKABE_DISPLAY_NAME}盤面 ${height}行${width}列`}
        className="grid size-full touch-none select-none gap-px bg-(--nurikabe-rule) shadow-[0_0_0_1.5px_var(--nurikabe-frame)] [-webkit-touch-callout:none]"
        style={{
          gridTemplateColumns: `repeat(${width}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${height}, minmax(0, 1fr))`,
          fontSize: `calc(100cqw / ${width} * 0.55)`,
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onLostPointerCapture={handlePointerEnd}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={handleKeyDown}
      >
        {cells.map((view, cellIndex) => {
          const { row, column } = getNurikabeCellPosition(width, cellIndex);
          return (
            <NurikabeCell
              key={`${row}:${column}`}
              width={width}
              cellIndex={cellIndex}
              view={view}
              solved={solved}
              clearWaveStep={clearWaveSteps[cellIndex] ?? null}
              disabled={interactionDisabled}
              isTabStop={cellIndex === focusableCell}
              onPress={pressCell}
              onFocus={setFocusableCell}
            />
          );
        })}
      </div>
    </div>
  );
}
