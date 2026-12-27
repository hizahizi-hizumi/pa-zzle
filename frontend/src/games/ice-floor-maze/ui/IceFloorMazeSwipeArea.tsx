import {
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  useRef,
} from "react";

import type { IceFloorMazeDirection } from "@/games/ice-floor-maze/puzzle/rules";
import { cn } from "@/lib/utils";

type IceFloorMazeSwipeTouchArea = "whole" | "start-targets";

type IceFloorMazeSwipeAreaProps = {
  disabled: boolean;
  onSwipe: (direction: IceFloorMazeDirection) => void;
  touchArea?: IceFloorMazeSwipeTouchArea;
  children: ReactNode;
};

const SWIPE_THRESHOLD_PX = 18;

function getSwipeDirection(
  deltaX: number,
  deltaY: number,
): IceFloorMazeDirection | null {
  if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) < SWIPE_THRESHOLD_PX) {
    return null;
  }
  if (Math.abs(deltaX) > Math.abs(deltaY)) {
    return deltaX < 0 ? "left" : "right";
  }
  return deltaY < 0 ? "up" : "down";
}

type SwipeGesture = {
  pointerId: number;
  startX: number;
  startY: number;
  decided: boolean;
};

const TAP_CONTROL_SELECTOR =
  "button, a, input, select, textarea, [role='button']";

function findTapControl(target: EventTarget): Element | null {
  return target instanceof Element
    ? target.closest(TAP_CONTROL_SELECTOR)
    : null;
}

type ControlPress = {
  control: Element | null;
  startX: number;
  startY: number;
};

/** start-targets では親がスクロールを止めないため、この属性を付ける側で touch-action: none を指定する。 */
export const SWIPE_START_TARGET_ATTRIBUTE = "data-swipe-start-target";

function startsOnSwipeStartTarget(target: EventTarget): boolean {
  return (
    target instanceof Element &&
    target.closest(`[${SWIPE_START_TARGET_ATTRIBUTE}]`) !== null
  );
}

export function IceFloorMazeSwipeArea({
  disabled,
  onSwipe,
  touchArea = "whole",
  children,
}: IceFloorMazeSwipeAreaProps) {
  const gesture = useRef<SwipeGesture | null>(null);
  const press = useRef<ControlPress | null>(null);

  function notePress(event: PointerEvent<HTMLElement>) {
    if (event.isPrimary) {
      press.current = {
        control: findTapControl(event.target),
        startX: event.clientX,
        startY: event.clientY,
      };
    }
  }

  // ボタンは指を離した位置だけで押したことにするので、ボタンの上をなぞったスワイプは届く前に止める。
  function stopSwipeFromPressing(event: PointerEvent<HTMLElement>) {
    if (
      event.pointerType !== "mouse" &&
      press.current !== null &&
      getSwipeDirection(
        event.clientX - press.current.startX,
        event.clientY - press.current.startY,
      ) !== null
    ) {
      press.current = null;
      event.stopPropagation();
    }
  }

  // 指を離した時に押したボタンが消えると、後から届く click が、同じ位置に現れた別のボタンに当たる。
  function stopClickOnUnpressedControl(event: MouseEvent<HTMLElement>) {
    const pressed = press.current;
    press.current = null;
    if (
      event.detail !== 0 &&
      pressed !== null &&
      findTapControl(event.target) !== pressed.control
    ) {
      event.stopPropagation();
    }
  }

  function handlePointerDown(event: PointerEvent<HTMLElement>) {
    if (
      disabled ||
      !event.isPrimary ||
      event.button !== 0 ||
      findTapControl(event.target) !== null ||
      (touchArea === "start-targets" &&
        event.pointerType === "touch" &&
        !startsOnSwipeStartTarget(event.target))
    ) {
      return;
    }

    gesture.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      decided: false,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function handlePointerMove(event: PointerEvent<HTMLElement>) {
    const current = gesture.current;
    if (
      disabled ||
      !current ||
      current.decided ||
      current.pointerId !== event.pointerId
    ) {
      return;
    }

    const direction = getSwipeDirection(
      event.clientX - current.startX,
      event.clientY - current.startY,
    );
    if (!direction) {
      return;
    }

    current.decided = true;
    onSwipe(direction);
  }

  function handlePointerEnd(event: PointerEvent<HTMLElement>) {
    if (gesture.current?.pointerId === event.pointerId) {
      gesture.current = null;
    }
  }

  return (
    <div
      className={cn(
        "flex min-h-0 flex-1 select-none flex-col",
        touchArea === "whole" && "touch-none",
      )}
      onPointerDownCapture={notePress}
      onPointerUpCapture={stopSwipeFromPressing}
      onClickCapture={stopClickOnUnpressedControl}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
    >
      {children}
    </div>
  );
}

export const _private = { getSwipeDirection };
