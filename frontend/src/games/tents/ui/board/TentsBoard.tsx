import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useCellSecondaryClick } from "@/components/cell-secondary-click";
import { TENTS_DISPLAY_NAME } from "@/games/tents/display-name";
import type { TentsOperation } from "@/games/tents/play/use-tents-play";
import {
  getTentsCellPosition,
  type TentsPlacement,
} from "@/games/tents/puzzle/board";
import type { TentsCycleDirection } from "@/games/tents/puzzle/transitions";
import type { TentsBoardView } from "@/games/tents/session/session";
import {
  animateOperation,
  animateTreePress,
} from "@/games/tents/ui/board/animate-operation";
import {
  getTentsBoardLayout,
  getTentsGridTemplate,
  getTentsReferencePixel,
  type TentsBoardPoint,
  type TentsLineNumbers,
  toTentsGridPoint,
} from "@/games/tents/ui/board/board-geometry";
import { listTentsClearLights } from "@/games/tents/ui/board/clear/clear-steps";
import {
  type FingerPress,
  findTappedCell,
  listSweptCells,
  moveFingerPress,
  startFingerPress,
} from "@/games/tents/ui/board/finger-sweep";
import {
  type TentsArrowKeyMove,
  tentsArrowKeys,
  tentsPlacementKeys,
} from "@/games/tents/ui/board/keyboard-input";
import { listTentsLands } from "@/games/tents/ui/board/land";
import { CAMP_ICON_CELL_SPAN } from "@/games/tents/ui/board/TentsBoard/camp-icon-geometry";
import {
  TENTS_CELL_INDEX_ATTRIBUTE,
  TentsCell,
} from "@/games/tents/ui/board/TentsBoard/TentsCell";
import { TentsLandLayer } from "@/games/tents/ui/board/TentsBoard/TentsLandLayer";
import {
  type TentsLineAttention,
  TentsLineNumber,
} from "@/games/tents/ui/board/TentsBoard/TentsLineNumber";
import { TentsNightLights } from "@/games/tents/ui/board/TentsBoard/TentsNightLights";
import {
  campColorStyle,
  FINAL_NIGHT_OPACITY,
} from "@/games/tents/ui/camp-colors";
import { cn } from "@/lib/utils";

type TentsBoardProps = {
  board: TentsBoardView;
  operation?: TentsOperation | null;
  interactionDisabled: boolean;
  completed?: boolean;
  lineNumbers?: TentsLineNumbers;
  /** `false` なら、なぞっても草を生やさず、盤面に触れた指で画面を送れる。押すだけの盤面で使う。 */
  sweepable?: boolean;
  /** チュートリアルで注目させる所。`rows` と `columns` は外の数字の行と列。ほかのマスは覆い、ほかの数字は薄くする。その間は、数がそろった数字の薄さを外す。 */
  spotlight?: {
    cellIndices: readonly number[];
    rows: readonly number[];
    columns: readonly number[];
  } | null;
  /** キーはマスの番号。 */
  cellOverlays?: ReadonlyMap<number, ReactNode>;
  onCycleCell: (cellIndex: number, direction: TentsCycleDirection) => void;
  onPlaceCell: (cellIndex: number, placement: TentsPlacement) => void;
  /** 何も置けない木を押したとき。 */
  onPressTree?: () => void;
  /** なぞりの間、始めのマスから今の指の位置までのマスを渡し直す。 */
  onSweepGrass: (sweptCellIndices: readonly number[]) => void;
  onSweepEnd: () => void;
  onSweepCancel: () => void;
};

type ActivePress = { pointerId: number; press: FingerPress };

const placementByInputKey: ReadonlyMap<string, TentsPlacement> = new Map(
  tentsPlacementKeys.map(({ key, placement }) => [key, placement]),
);

const offsetByArrowKey: ReadonlyMap<string, TentsArrowKeyMove> = new Map(
  tentsArrowKeys.map((move) => [move.key, move]),
);

function findCellIndex(target: EventTarget): number | null {
  const cell =
    target instanceof Element
      ? target.closest(`[${TENTS_CELL_INDEX_ATTRIBUTE}]`)
      : null;
  return cell ? Number(cell.getAttribute(TENTS_CELL_INDEX_ATTRIBUTE)) : null;
}

/** 小さいマスでも葉が細くなりすぎないよう、太さはマスの一辺の平方根に合わせて縮める。 */
function getGrassBladeWidth(size: number): number {
  return 2.4 * Math.sqrt(CAMP_ICON_CELL_SPAN * getTentsReferencePixel(size));
}

function hasModifierKey(event: ReactKeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

export function TentsBoard({
  board,
  operation = null,
  interactionDisabled,
  completed = false,
  lineNumbers = "shown",
  sweepable = true,
  spotlight = null,
  cellOverlays,
  onCycleCell,
  onPlaceCell,
  onPressTree,
  onSweepGrass,
  onSweepEnd,
  onSweepCancel,
}: TentsBoardProps) {
  const { size, cells, rows, columns } = board;
  const [focusableCellIndex, setFocusableCellIndex] = useState(0);
  const cellElementRefs = useRef(new Map<number, HTMLButtonElement>());
  const activePressRef = useRef<ActivePress | null>(null);
  const secondaryClick = useCellSecondaryClick();
  const clearLights = useMemo(
    () => (completed ? listTentsClearLights(board) : []),
    [completed, board],
  );
  const lands = useMemo(() => listTentsLands({ size, cells }), [size, cells]);

  // 動きを流し終えた操作。読み込み直した直後に復元した操作と、操作の無い描き直しでは流さない。
  const animatedOperationIdRef = useRef(operation?.id ?? null);
  useLayoutEffect(() => {
    if (!operation || animatedOperationIdRef.current === operation.id) {
      return;
    }
    animatedOperationIdRef.current = operation.id;
    animateOperation(operation, (cellIndex) =>
      cellElementRefs.current.get(cellIndex),
    );
  }, [operation]);

  const handleCellElementChange = useCallback(
    (cellIndex: number, element: HTMLButtonElement | null) => {
      if (element) {
        cellElementRefs.current.set(cellIndex, element);
      } else {
        cellElementRefs.current.delete(cellIndex);
      }
    },
    [],
  );

  function pressCell(cellIndex: number, direction: TentsCycleDirection): void {
    if (cells[cellIndex]?.square === "ground") {
      onCycleCell(cellIndex, direction);
    } else {
      animateTreePress(cellElementRefs.current.get(cellIndex));
      onPressTree?.();
    }
  }

  function toGridPoint(event: ReactPointerEvent<HTMLElement>): TentsBoardPoint {
    return toTentsGridPoint(
      size,
      event.currentTarget.getBoundingClientRect(),
      event,
      lineNumbers,
    );
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLElement>): void {
    secondaryClick.handlePointerDown(event);
    const isMainButton = event.pointerType !== "mouse" || event.button === 0;
    if (
      interactionDisabled ||
      !event.isPrimary ||
      !isMainButton ||
      activePressRef.current
    ) {
      return;
    }
    // 指が盤面の外へ出ても、なぞりを追い続ける。
    event.currentTarget.setPointerCapture?.(event.pointerId);
    activePressRef.current = {
      pointerId: event.pointerId,
      press: startFingerPress(size, toGridPoint(event)),
    };
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLElement>): void {
    const active = activePressRef.current;
    if (active?.pointerId !== event.pointerId) {
      return;
    }
    const press = moveFingerPress(size, active.press, toGridPoint(event));
    if (press !== active.press) {
      activePressRef.current = { ...active, press };
      if (sweepable) {
        onSweepGrass(listSweptCells(size, press));
      }
    }
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLElement>): void {
    // 動かした知らせの無いまま離した所まで飛ぶ速いなぞりを、取りこぼさない。
    handlePointerMove(event);
    const active = activePressRef.current;
    if (active?.pointerId !== event.pointerId) {
      return;
    }
    activePressRef.current = null;
    if (active.press.axis !== null) {
      if (sweepable) {
        onSweepEnd();
      }
      return;
    }
    const tappedCell = findTappedCell(size, active.press);
    if (tappedCell !== null) {
      pressCell(tappedCell, "forward");
    }
  }

  function cancelPress(): void {
    const active = activePressRef.current;
    activePressRef.current = null;
    if (sweepable && active && active.press.axis !== null) {
      onSweepCancel();
    }
  }

  function handlePointerCancel(event: ReactPointerEvent<HTMLElement>): void {
    if (activePressRef.current?.pointerId === event.pointerId) {
      cancelPress();
    }
  }

  function handleContextMenu(event: ReactMouseEvent<HTMLElement>): void {
    const cellIndex = findCellIndex(event.target);
    secondaryClick.handleContextMenu(event, () => {
      // macOS の Ctrl＋クリックは、主ボタンを押した扱いのまま右クリックになる。
      cancelPress();
      if (!interactionDisabled && cellIndex !== null) {
        pressCell(cellIndex, "backward");
      }
    });
  }

  function moveFocus({ rowOffset, columnOffset }: TentsArrowKeyMove): void {
    const { row, column } = getTentsCellPosition(size, focusableCellIndex);
    const nextRow = Math.min(size - 1, Math.max(0, row + rowOffset));
    const nextColumn = Math.min(size - 1, Math.max(0, column + columnOffset));
    const nextCellIndex = nextRow * size + nextColumn;
    setFocusableCellIndex(nextCellIndex);
    cellElementRefs.current.get(nextCellIndex)?.focus();
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>): void {
    if (interactionDisabled || hasModifierKey(event)) {
      return;
    }

    const move = offsetByArrowKey.get(event.key);
    if (move) {
      event.preventDefault();
      moveFocus(move);
      return;
    }

    const placement = placementByInputKey.get(event.key);
    if (placement !== undefined) {
      event.preventDefault();
      onPlaceCell(focusableCellIndex, placement);
    }
  }

  function getLineAttention(
    axis: "row" | "column",
    line: number,
  ): TentsLineAttention {
    if (spotlight === null) {
      return "none";
    }
    const lines = axis === "row" ? spotlight.rows : spotlight.columns;
    return lines.includes(line) ? "focused" : "dimmed";
  }

  const numberedLines =
    lineNumbers === "hidden"
      ? []
      : [
          ...columns.map(
            (view, line) => ({ axis: "column", line, view }) as const,
          ),
          ...rows.map((view, line) => ({ axis: "row", line, view }) as const),
        ];
  const gridTemplate = getTentsGridTemplate(size, lineNumbers);
  return (
    <div className="size-full [container-type:inline-size]">
      <div
        role="group"
        aria-label={`${TENTS_DISPLAY_NAME}盤面`}
        data-completed={completed || undefined}
        data-marks-settled={operation === null || undefined}
        // 盤面をなぞる間に、ページを送ったり、文字を選んだり、長押しのメニューを出したりさせない。
        className={cn(
          "relative isolate grid size-full select-none [-webkit-touch-callout:none]",
          sweepable && "touch-none",
        )}
        style={
          {
            ...campColorStyle,
            gridTemplateColumns: gridTemplate.columns,
            gridTemplateRows: gridTemplate.rows,
            "--tents-cell-size": `calc(100cqw / ${getTentsBoardLayout(size, lineNumbers).width})`,
            "--tents-grass-blade-width": getGrassBladeWidth(size),
          } as CSSProperties
        }
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onLostPointerCapture={handlePointerCancel}
        onContextMenu={handleContextMenu}
        onKeyDown={handleKeyDown}
      >
        <TentsLandLayer
          size={size}
          lands={lands}
          spotlightArea={spotlight !== null}
        />
        {numberedLines.map(({ axis, line, view }) => (
          <TentsLineNumber
            key={`${axis}:${line}`}
            size={size}
            axis={axis}
            line={line}
            view={view}
            completed={completed}
            attention={getLineAttention(axis, line)}
          />
        ))}
        {cells.map(function renderCell(view, cellIndex) {
          const { row, column } = getTentsCellPosition(size, cellIndex);
          return (
            <TentsCell
              key={`${row}:${column}`}
              row={row}
              column={column}
              cellIndex={cellIndex}
              view={view}
              disabled={interactionDisabled}
              focusable={cellIndex === focusableCellIndex}
              spotlit={spotlight?.cellIndices.includes(cellIndex) ?? false}
              overlay={cellOverlays?.get(cellIndex)}
              onElementChange={handleCellElementChange}
              onKeyPress={(index) => pressCell(index, "forward")}
              onFocus={setFocusableCellIndex}
            />
          );
        })}
        {completed && (
          <>
            <span
              aria-hidden="true"
              data-clear-part="board-dusk"
              className="pointer-events-none z-1 bg-(--camp-night)"
              style={{
                gridRow: "2 / -1",
                gridColumn: "2 / -2",
                opacity: FINAL_NIGHT_OPACITY,
              }}
            />
            <TentsNightLights
              size={size}
              lineNumbers={lineNumbers}
              lights={clearLights}
            />
          </>
        )}
      </div>
    </div>
  );
}
