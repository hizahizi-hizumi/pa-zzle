import {
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  useRef,
} from "react";
import { isInsideElement } from "@/components/touch-tap";

export type KeyPressHandlers = {
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerUp?: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerCancel?: () => void;
  onMouseDown: (event: ReactMouseEvent<HTMLElement>) => void;
  onClick: (event: ReactMouseEvent<HTMLElement>) => void;
};

function isPressingButton(event: ReactPointerEvent<HTMLElement>): boolean {
  return event.pointerType !== "mouse" || event.button === 0;
}

// 画面のキーを押した後の Enter が、そのキーではなく決定に届くようにする。
function keepFocus(event: ReactMouseEvent<HTMLElement>): void {
  event.preventDefault();
}

// 指とマウスはポインターの側で受けるので、続いて来る click はキーボードで押したものだけを受ける。
function createKeyboardClickHandler(onPress: () => void) {
  return function handleClick(event: ReactMouseEvent<HTMLElement>) {
    if (event.detail === 0) {
      onPress();
    }
  };
}

// useTouchTap は重ねて押した2つ目の指を捨てるので、両手の親指で速く打てるよう、どの指も触れた時に受ける。
export function createTouchDownHandlers(onPress: () => void): KeyPressHandlers {
  return {
    onPointerDown(event) {
      if (isPressingButton(event)) {
        onPress();
      }
    },
    onMouseDown: keepFocus,
    onClick: createKeyboardClickHandler(onPress),
  };
}

// 指をずらせばやめられるよう、離した時に受ける。
export function useReleaseHandlers(onPress: () => void): KeyPressHandlers {
  const pressedPointerIdRef = useRef<number | null>(null);
  return {
    onPointerDown(event) {
      if (isPressingButton(event)) {
        // 外へずらして離した時も、このキーで受けて押すのをやめる。
        event.currentTarget.setPointerCapture?.(event.pointerId);
        pressedPointerIdRef.current = event.pointerId;
      }
    },
    onPointerUp(event) {
      const pressed = pressedPointerIdRef.current === event.pointerId;
      pressedPointerIdRef.current = null;
      if (pressed && isInsideElement(event)) {
        onPress();
      }
    },
    onPointerCancel() {
      pressedPointerIdRef.current = null;
    },
    onMouseDown: keepFocus,
    onClick: createKeyboardClickHandler(onPress),
  };
}
