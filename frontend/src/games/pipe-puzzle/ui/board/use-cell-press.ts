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
  onPointerLeave: (event: ReactPointerEvent<HTMLElement>) => void;
  onContextMenu: (event: ReactMouseEvent<HTMLElement>) => void;
};

type CellPressCallbacks = {
  onPressCell: (cellIndex: number) => void;
  /** 渡さなければ、長押しは離したときに押したことになり、右クリックでは何も起こさない。 */
  onSecondaryPressCell?: (cellIndex: number) => void;
};

type PendingLongPress = {
  pointerId: number;
  timer: number;
  /** 離したときに、押したことにもしない。 */
  cancelTap: () => void;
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
  const pendingLongPressRef = useRef<PendingLongPress | null>(null);
  // 長押しを知らせた後にも、マウスでは離したときの click が、ペンでは contextmenu が届く。
  const longPressedRef = useRef(false);
  useEffect(
    () => () => window.clearTimeout(pendingLongPressRef.current?.timer),
    [],
  );

  function stopLongPress(): void {
    window.clearTimeout(pendingLongPressRef.current?.timer);
    pendingLongPressRef.current = null;
  }

  /** 前の指を離したときに、次の指の長押しを止めない。 */
  function stopLongPressOf({
    pointerId,
  }: ReactPointerEvent<HTMLElement>): void {
    if (pendingLongPressRef.current?.pointerId === pointerId) {
      stopLongPress();
    }
  }

  function startLongPress(
    { pointerId }: ReactPointerEvent<HTMLElement>,
    cellIndex: number,
    cancelTap: () => void,
  ): void {
    if (!onSecondaryPressCell) {
      return;
    }
    const timer = window.setTimeout(() => {
      pendingLongPressRef.current = null;
      longPressedRef.current = true;
      cancelTap();
      onSecondaryPressCell(cellIndex);
    }, LONG_PRESS_MS);
    pendingLongPressRef.current = { pointerId, timer, cancelTap };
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
          longPressedRef.current = false;
          if (event.pointerType === "mouse") {
            if (event.button === 0) {
              startLongPress(event, cellIndex, () => {});
            }
            return;
          }
          const touchedCell = resolveTouchedCell(cellIndex, event);
          const touchHandlers = getTapHandlers(() => onPressCell(touchedCell));
          touchHandlers.onPointerDown(event);
          startLongPress(event, touchedCell, () =>
            touchHandlers.onPointerCancel(event),
          );
        },
        onPointerMove(event) {
          if (event.pointerType !== "mouse" && !isInsideElement(event)) {
            stopLongPressOf(event);
          }
        },
        onPointerLeave(event) {
          // 指は押し始めたマスに留まるので、外へ出たかは onPointerMove で見る。
          if (event.pointerType === "mouse") {
            stopLongPressOf(event);
          }
        },
        onPointerUp(event) {
          stopLongPressOf(event);
          tapHandlers.onPointerUp(event);
        },
        onPointerCancel(event) {
          stopLongPressOf(event);
          tapHandlers.onPointerCancel(event);
        },
        onClick(event) {
          const longPressed = longPressedRef.current && event.detail !== 0;
          longPressedRef.current = false;
          if (!longPressed) {
            tapHandlers.onClick(event);
          }
        },
        onContextMenu(event) {
          secondaryClick.handleContextMenu(event, () => {
            if (longPressedRef.current) {
              return;
            }
            // Mac の control を押したクリックは左ボタンの押しとしても、ペンの長押しは離したときの押しとしても届く。
            pendingLongPressRef.current?.cancelTap();
            stopLongPress();
            onSecondaryPressCell?.(cellIndex);
          });
        },
      };
    },
  };
}
