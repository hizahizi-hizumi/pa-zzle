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
  // マウスでは、長押しの後に離したときにも click が届く。
  const mouseLongPressedRef = useRef(false);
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

  function startLongPress(onLongPress: () => void): void {
    longPressTimerRef.current = window.setTimeout(onLongPress, LONG_PRESS_MS);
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
            mouseLongPressedRef.current = false;
            if (onSecondaryPressCell && event.button === 0) {
              startLongPress(() => {
                mouseLongPressedRef.current = true;
                onSecondaryPressCell(cellIndex);
              });
            }
            return;
          }
          const touchedCell = resolveTouchedCell(cellIndex, event);
          const touchHandlers = getTapHandlers(() => onPressCell(touchedCell));
          touchHandlers.onPointerDown(event);
          if (onSecondaryPressCell) {
            startLongPress(() => {
              // 離したときに、押したことにもしない。
              touchHandlers.onPointerCancel(event);
              onSecondaryPressCell(touchedCell);
            });
          }
        },
        onPointerMove(event) {
          if (event.pointerType !== "mouse" && !isInsideElement(event)) {
            stopLongPress();
          }
        },
        onPointerLeave(event) {
          // 指は押し始めたマスに留まり、離した後に届くので、次の指の長押しを止めないようマウスだけにする。
          if (event.pointerType === "mouse") {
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
        onClick(event) {
          const longPressed = mouseLongPressedRef.current && event.detail !== 0;
          mouseLongPressedRef.current = false;
          if (!longPressed) {
            tapHandlers.onClick(event);
          }
        },
        onContextMenu(event) {
          secondaryClick.handleContextMenu(event, () => {
            // Mac の control を押したクリックは、左ボタンの押しとしても届く。
            stopLongPress();
            onSecondaryPressCell?.(cellIndex);
          });
        },
      };
    },
  };
}
