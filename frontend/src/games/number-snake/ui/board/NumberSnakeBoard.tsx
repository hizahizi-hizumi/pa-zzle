import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  getTutorialSpotlightAreaColorStyle,
  TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE,
} from "@/components/TutorialSpotlight";
import { NUMBER_SNAKE_DISPLAY_NAME } from "@/games/number-snake/display-name";
import {
  findSurroundingNumberSnakeNumbers,
  getNumberSnakeCellPosition,
  isNumberSnakeGivenCell,
  type NumberSnakeBoard as NumberSnakeBoardState,
  type NumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import {
  listNumberSnakeLinks,
  listNumberSnakeSeparatedCells,
} from "@/games/number-snake/puzzle/rules";
import {
  type BoardPoint,
  findCellAt,
  listFingerCells,
} from "@/games/number-snake/ui/board/board-geometry";
import {
  hasModifierKey,
  numberSnakeArrowKeys,
} from "@/games/number-snake/ui/board/keyboard-input";
import { animateBlockingNumber } from "@/games/number-snake/ui/board/NumberSnakeBoard/animate-blocking-number";
import { animatePlacement } from "@/games/number-snake/ui/board/NumberSnakeBoard/animate-placement";
import { getOutwardAngle } from "@/games/number-snake/ui/board/NumberSnakeBoard/body-shape";
import { NumberSnakeBody } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeBody";
import {
  NumberSnakeCell,
  type NumberSnakeCellFigure,
} from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeCell";
import {
  numberSnakeTone,
  numberSnakeToneStyle,
} from "@/games/number-snake/ui/number-snake-tone";
import { cn } from "@/lib/utils";

export type NumberSnakeBoardTrace = {
  /** 始めたマスと、1回の動きでその先に続けて入ったマス。 */
  onBegin: (cellIndices: readonly number[]) => void;
  /** 1回の動きで続けて入ったマス。まとめて1つの操作として扱う。 */
  onExtend: (cellIndices: readonly number[]) => void;
  onEnd: () => void;
};

/** 指を離すまで、押しかなぞりかを決めない。別のマスへ入ったらなぞりにする。 */
type Finger = {
  pointerId: number;
  startCellIndex: number;
  point: BoardPoint;
  tracing: boolean;
};

/**
 * 指のスクロールを止める範囲。`numbered-cells` は数字のあるマスだけで止め、ほかのマスでは画面を送れるようにする。
 */
export type NumberSnakeTouchScrollLock = "board" | "numbered-cells";

/** マスを押した物。`keyboard` は、読み上げ機能の押しも含む。 */
export type NumberSnakePressSource = "pointer" | "keyboard";

type NumberSnakeBoardProps = {
  board: NumberSnakeBoardState;
  numbers: NumberSnakeNumbers;
  /** 盤面の、この数字の前と後ろでいちばん近い数字に印を付ける。 */
  selectedNumber?: number | null;
  /** 前後の数字でも印を付けないマス。ほかの印を重ねるマスを渡す。 */
  unringedCellIndices?: readonly number[];
  /** なぞりを始めたマスから進めないわけになっている数字。変わったときに、その数字を揺らす。 */
  blockingNumber?: number | null;
  interactionDisabled: boolean;
  /** キーはマスの番号。 */
  cellOverlays?: ReadonlyMap<number, ReactNode>;
  /** チュートリアルの覆いを、盤面の範囲に掛ける。 */
  spotlightArea?: boolean;
  onPressCell: (cellIndex: number, source: NumberSnakePressSource) => void;
  /** 渡さない盤面は、押すことだけを受ける。 */
  trace?: NumberSnakeBoardTrace;
  touchScrollLock?: NumberSnakeTouchScrollLock;
};

export function NumberSnakeBoard({
  board,
  numbers,
  selectedNumber = null,
  unringedCellIndices = [],
  blockingNumber = null,
  interactionDisabled,
  cellOverlays,
  spotlightArea = false,
  onPressCell,
  trace,
  touchScrollLock = "board",
}: NumberSnakeBoardProps) {
  const { size } = board;
  const [focusableCellIndex, setFocusableCellIndex] = useState(0);
  const cellElementRefs = useRef(new Map<number, HTMLButtonElement>());
  const boardRef = useRef<HTMLDivElement>(null);
  const fingerRef = useRef<Finger | null>(null);
  const links = useMemo(
    () => listNumberSnakeLinks(size, numbers),
    [size, numbers],
  );
  const separatedCells = listNumberSnakeSeparatedCells(links);
  const completed = links.every(({ state }) => state === "connected");
  const surrounding =
    selectedNumber === null
      ? null
      : findSurroundingNumberSnakeNumbers(numbers, selectedNumber);

  // 開いたときから並んでいる数字は動かさず、描いた後に変わった分だけを動かす。
  const drawnRef = useRef({ numbers, links });
  useLayoutEffect(() => {
    const before = drawnRef.current;
    drawnRef.current = { numbers, links };
    if (boardRef.current && before.numbers !== numbers) {
      animatePlacement(boardRef.current, size, before, { numbers, links });
    }
  }, [size, numbers, links]);

  useLayoutEffect(() => {
    if (boardRef.current && blockingNumber !== null) {
      animateBlockingNumber(boardRef.current, blockingNumber);
    }
  }, [blockingNumber]);

  const handleCellPress = useCallback(
    (cellIndex: number) => onPressCell(cellIndex, "keyboard"),
    [onPressCell],
  );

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

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>): void {
    const move = numberSnakeArrowKeys.find(({ key }) => key === event.key);
    if (interactionDisabled || !move || hasModifierKey(event)) {
      return;
    }
    event.preventDefault();
    const { row, column } = getNumberSnakeCellPosition(
      size,
      focusableCellIndex,
    );
    const nextRow = Math.min(size - 1, Math.max(0, row + move.rowOffset));
    const nextColumn = Math.min(
      size - 1,
      Math.max(0, column + move.columnOffset),
    );
    const nextCellIndex = nextRow * size + nextColumn;
    setFocusableCellIndex(nextCellIndex);
    cellElementRefs.current.get(nextCellIndex)?.focus();
  }

  function toBoardPoint(event: ReactPointerEvent<HTMLElement>): BoardPoint {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * size,
      y: ((event.clientY - rect.top) / rect.height) * size,
    };
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>): void {
    const isMainButton = event.pointerType !== "mouse" || event.button === 0;
    const point = toBoardPoint(event);
    const cellIndex = findCellAt(size, point);
    if (
      interactionDisabled ||
      !event.isPrimary ||
      !isMainButton ||
      cellIndex === null
    ) {
      return;
    }
    // 既定の動きは止めない。押したマスへフォーカスが移り、そこからキーボードで続けられる。
    event.currentTarget.setPointerCapture?.(event.pointerId);
    fingerRef.current = {
      pointerId: event.pointerId,
      startCellIndex: cellIndex,
      point,
      tracing: false,
    };
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>): void {
    const finger = fingerRef.current;
    if (!trace || finger?.pointerId !== event.pointerId) {
      return;
    }
    const point = toBoardPoint(event);
    const cellIndices = listFingerCells(size, finger.point, point);
    finger.point = point;
    if (finger.tracing) {
      if (cellIndices.length > 0) {
        trace.onExtend(cellIndices);
      }
      return;
    }
    const firstOtherIndex = cellIndices.findIndex(
      (cellIndex) => cellIndex !== finger.startCellIndex,
    );
    if (firstOtherIndex >= 0) {
      finger.tracing = true;
      trace.onBegin([
        finger.startCellIndex,
        ...cellIndices.slice(firstOtherIndex),
      ]);
    }
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>): void {
    const finger = fingerRef.current;
    if (finger?.pointerId !== event.pointerId) {
      return;
    }
    fingerRef.current = null;
    if (finger.tracing) {
      trace?.onEnd();
    } else if (
      findCellAt(size, toBoardPoint(event)) === finger.startCellIndex
    ) {
      onPressCell(finger.startCellIndex, "pointer");
    }
  }

  // ブラウザが指を取ったときは、押しとして受けない。
  function handlePointerCancel(event: ReactPointerEvent<HTMLDivElement>): void {
    const finger = fingerRef.current;
    if (finger?.pointerId !== event.pointerId) {
      return;
    }
    fingerRef.current = null;
    if (finger.tracing) {
      trace?.onEnd();
    }
  }

  function getFigure(number: number, cellIndex: number): NumberSnakeCellFigure {
    const [before, after] = [links[number - 2], links[number - 1]].map(
      (link) => (link?.state === "connected" ? link : null),
    );
    const connected = before !== null || after !== null;
    if (number === 1) {
      const neighbor = after?.cellIndices[1] ?? null;
      const outwardAngle = getOutwardAngle(size, cellIndex, neighbor);
      return {
        connected,
        end: { kind: "tail", outwardAngle },
        completed,
      };
    }
    if (number === numbers.length) {
      const neighbor = before?.cellIndices[0] ?? null;
      const outwardAngle = getOutwardAngle(size, cellIndex, neighbor);
      return {
        connected,
        end: { kind: "head", outwardAngle },
        completed,
      };
    }
    return { connected, end: null, completed };
  }

  return (
    <div
      ref={boardRef}
      role="group"
      aria-label={`${NUMBER_SNAKE_DISPLAY_NAME}盤面`}
      {...(spotlightArea && { [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" })}
      className={cn(
        "relative size-full select-none rounded-[4%] bg-(--snake-board) inset-ring inset-ring-(--snake-empty) [-webkit-touch-callout:none] [container-type:inline-size]",
        trace && touchScrollLock === "board"
          ? "touch-none"
          : "touch-manipulation",
      )}
      style={
        {
          ...numberSnakeToneStyle,
          ...getTutorialSpotlightAreaColorStyle(numberSnakeTone.board),
        } as CSSProperties
      }
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
    >
      <NumberSnakeBody size={size} links={links} completed={completed} />
      <div
        className="relative grid size-full"
        style={{
          gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
        }}
      >
        {numbers.map((number, cellIndex) => {
          const { row, column } = getNumberSnakeCellPosition(size, cellIndex);
          return (
            <NumberSnakeCell
              key={`${row}:${column}`}
              row={row}
              column={column}
              cellIndex={cellIndex}
              view={{
                number,
                given: isNumberSnakeGivenCell(board, cellIndex),
                separated: separatedCells.has(cellIndex),
              }}
              figure={number === null ? null : getFigure(number, cellIndex)}
              ringed={
                number !== null &&
                (number === surrounding?.before ||
                  number === surrounding?.after) &&
                !unringedCellIndices.includes(cellIndex)
              }
              disabled={interactionDisabled}
              locksTouchScroll={
                trace !== undefined &&
                touchScrollLock === "numbered-cells" &&
                number !== null
              }
              focusable={cellIndex === focusableCellIndex}
              overlay={cellOverlays?.get(cellIndex)}
              onPress={handleCellPress}
              onElementChange={handleCellElementChange}
              onFocus={setFocusableCellIndex}
            />
          );
        })}
      </div>
    </div>
  );
}
