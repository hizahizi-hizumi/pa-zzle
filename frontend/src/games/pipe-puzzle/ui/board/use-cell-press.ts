import {
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
} from "react";

import { useCellSecondaryClick } from "@/components/cell-secondary-click";
import {
  isInsideElement,
  type OverlappingTapHandlers,
  useOverlappingTouchTap,
} from "@/components/touch-tap";
import { type LocatedTap, resolveRepeatedTap } from "@/games/repeated-tap";

const LONG_PRESS_MS = 450;

export type CellPressHandlers = OverlappingTapHandlers & {
  onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
  onContextMenu: (event: ReactMouseEvent<HTMLElement>) => void;
};

type CellPressCallbacks = {
  onPressCell: (cellIndex: number) => void;
  /** 渡さなければ、長押しは離したときに押したことになり、右クリックでは何も起こさない。 */
  onSecondaryPressCell?: (cellIndex: number) => void;
};

/** 盤全体で1つ使い、押す・長押し・右クリックをマスごとに受け分ける。 */
export function useCellPress({
  onPressCell,
  onSecondaryPressCell,
}: CellPressCallbacks): {
  getCellPressHandlers: (cellIndex: number) => CellPressHandlers;
} {
  const { getTapHandlers } = useOverlappingTouchTap();
  const secondaryClick = useCellSecondaryClick();
  const previousTouchRef = useRef<LocatedTap | null>(null);
  const longPressTimerRef = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(longPressTimerRef.current), []);

  function stopLongPress(): void {
    window.clearTimeout(longPressTimerRef.current);
  }

  function resolveTouchedCell(
    cellIndex: number,
    { clientX, clientY, timeStamp }: ReactPointerEvent<HTMLElement>,
  ): number {
    const touch = { target: cellIndex, clientX, clientY, timeStamp };
    const touchedCell =
      resolveRepeatedTap(previousTouchRef.current, touch) ?? cellIndex;
    previousTouchRef.current = { ...touch, target: touchedCell };
    return touchedCell;
  }

  return {
    getCellPressHandlers(cellIndex) {
      const tapHandlers = getTapHandlers(() => onPressCell(cellIndex));
      return {
        ...tapHandlers,
        onPointerDown(event) {
          secondaryClick.handlePointerDown(event);
          stopLongPress();
          if (event.pointerType === "mouse") {
            return;
          }
          const touchedCell = resolveTouchedCell(cellIndex, event);
          const touchHandlers = getTapHandlers(() => onPressCell(touchedCell));
          touchHandlers.onPointerDown(event);
          if (onSecondaryPressCell) {
            longPressTimerRef.current = window.setTimeout(() => {
              // 離したときに、押したことにもしない。
              touchHandlers.onPointerCancel(event);
              onSecondaryPressCell(touchedCell);
            }, LONG_PRESS_MS);
          }
        },
        onPointerMove(event) {
          if (event.pointerType !== "mouse" && !isInsideElement(event)) {
            stopLongPress();
          }
        },
        onPointerUp(event) {
          stopLongPress();
          tapHandlers.onPointerUp(event);
        },
        onPointerCancel(event) {
          stopLongPress();
          tapHandlers.onPointerCancel(event);
        },
        onContextMenu(event) {
          secondaryClick.handleContextMenu(event, () =>
            onSecondaryPressCell?.(cellIndex),
          );
        },
      };
    },
  };
}
