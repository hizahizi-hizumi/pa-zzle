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
import { animateOperation } from "@/games/tents/ui/board/animate-operation";
import {
  getTentsBoardSpan,
  getTentsGridTemplate,
  type TentsBoardPoint,
  type TentsLineNumbers,
  toTentsGridPoint,
} from "@/games/tents/ui/board/board-geometry";
import { listTentsClearLights } from "@/games/tents/ui/board/clear/clear-steps";
import { getClearLightOffsetMs } from "@/games/tents/ui/board/clear/clear-timing";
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
import {
  TENTS_CELL_INDEX_ATTRIBUTE,
  TentsCell,
} from "@/games/tents/ui/board/TentsBoard/TentsCell";
import { TentsLineNumber } from "@/games/tents/ui/board/TentsBoard/TentsLineNumber";
import { TentsNightLights } from "@/games/tents/ui/board/TentsBoard/TentsNightLights";
import { campColorStyle } from "@/games/tents/ui/camp-colors";
import { cn } from "@/lib/utils";

type TentsBoardProps = {
  board: TentsBoardView;
  operation?: TentsOperation | null;
  interactionDisabled: boolean;
  completed?: boolean;
  lineNumbers?: TentsLineNumbers;
  /**
   * 指で触れたときに画面を送らせない所。`board` は盤面の全体、`sweep-start` はなぞり始められる空き地だけ。
   * `none` は、押すだけの盤面を、画面を送る指のじゃまにならないように置く所で使う。
   */
  touchScrollLock?: "board" | "sweep-start" | "none";
  /** キーはマスの番号。 */
  cellOverlays?: ReadonlyMap<number, ReactNode>;
  onCycleCell: (cellIndex: number, direction: TentsCycleDirection) => void;
  onPlaceCell: (cellIndex: number, placement: TentsPlacement) => void;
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

function hasModifierKey(event: ReactKeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

export function TentsBoard({
  board,
  operation = null,
  interactionDisabled,
  completed = false,
  lineNumbers = "shown",
  touchScrollLock = "board",
  cellOverlays,
  onCycleCell,
  onPlaceCell,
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
  const lanternDelayByTent = new Map(
    clearLights.map((light) => [light.tentIndex, getClearLightOffsetMs(light)]),
  );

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

  const cycleForward = useCallback(
    (cellIndex: number) => onCycleCell(cellIndex, "forward"),
    [onCycleCell],
  );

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
      onSweepGrass(listSweptCells(size, press));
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
      onSweepEnd();
      return;
    }
    const tappedCell = findTappedCell(size, active.press);
    if (tappedCell !== null && cells[tappedCell]?.square === "ground") {
      onCycleCell(tappedCell, "forward");
    }
  }

  function cancelPress(): void {
    const active = activePressRef.current;
    activePressRef.current = null;
    if (active && active.press.axis !== null) {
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
      if (
        !interactionDisabled &&
        cellIndex !== null &&
        cells[cellIndex]?.square === "ground"
      ) {
        onCycleCell(cellIndex, "backward");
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
          touchScrollLock === "board" && "touch-none",
        )}
        style={
          {
            ...campColorStyle,
            gridTemplateColumns: gridTemplate,
            gridTemplateRows: gridTemplate,
            "--tents-cell-size": `calc(100cqw / ${getTentsBoardSpan(size, lineNumbers)})`,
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
        {numberedLines.map(({ axis, line, view }) => (
          <TentsLineNumber
            key={`${axis}:${line}`}
            axis={axis}
            line={line}
            view={view}
            completed={completed}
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
              lanternDelayMs={lanternDelayByTent.get(cellIndex) ?? null}
              disabled={interactionDisabled}
              focusable={cellIndex === focusableCellIndex}
              touchScrollLocked={
                touchScrollLock === "sweep-start" &&
                view.square === "ground" &&
                view.placement === null
              }
              overlay={cellOverlays?.get(cellIndex)}
              onElementChange={handleCellElementChange}
              onKeyPress={cycleForward}
              onFocus={setFocusableCellIndex}
            />
          );
        })}
        <span
          aria-hidden="true"
          className="pointer-events-none z-1 border-2 border-(--camp-frame)"
          style={{ gridRow: "2 / -1", gridColumn: "2 / -1" }}
        />
        {completed && <TentsNightLights size={size} lights={clearLights} />}
      </div>
    </div>
  );
}
