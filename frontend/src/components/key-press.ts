import {
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { isInsideElement } from "@/components/touch-tap";

export type KeyPressHandlers = {
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerUp?: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerCancel?: (event: ReactPointerEvent<HTMLElement>) => void;
  onLostPointerCapture?: (event: ReactPointerEvent<HTMLElement>) => void;
  onMouseDown: (event: ReactMouseEvent<HTMLElement>) => void;
  onClick: (event: ReactMouseEvent<HTMLElement>) => void;
};

// 押せないボタンにも、ポインターの知らせは届く。
function isDisabled({ currentTarget }: ReactPointerEvent<HTMLElement>) {
  return currentTarget.matches(":disabled");
}

function isPressingButton(event: ReactPointerEvent<HTMLElement>): boolean {
  return (
    !isDisabled(event) && (event.pointerType !== "mouse" || event.button === 0)
  );
}

function isReleasedInside(event: ReactPointerEvent<HTMLElement>): boolean {
  return !isDisabled(event) && isInsideElement(event);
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
function createTouchDownHandlers(onPress: () => void): KeyPressHandlers {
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
      if (pressed && isReleasedInside(event)) {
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

export type KeyPressTiming = "touch" | "release";

const REPEAT_START_MS = 400;
const REPEAT_INTERVAL_MS = 90;

// 押し続けると、続けて押したことにする。離した知らせはキーが外れると届かないので、押している間だけ画面にある部品の中で使う。
export function useRepeatingHandlers(
  onPress: () => void,
  pressTiming: KeyPressTiming,
  disabled: boolean,
): KeyPressHandlers {
  const [heldPointerId, setHeldPointerId] = useState<number | null>(null);
  const held = heldPointerId !== null;
  // 押せるように戻っても、前から触れている指では続きを押さない。
  if (held && disabled) {
    setHeldPointerId(null);
  }
  const pressedRef = useRef(false);
  const repeatPress = useEffectEvent(function press() {
    pressedRef.current = true;
    onPress();
  });

  useEffect(() => {
    if (!held) {
      return;
    }
    let timer = window.setTimeout(function repeat() {
      repeatPress();
      timer = window.setTimeout(repeat, REPEAT_INTERVAL_MS);
    }, REPEAT_START_MS);
    return () => window.clearTimeout(timer);
  }, [held]);

  function stop(event: ReactPointerEvent<HTMLElement>) {
    if (event.pointerId === heldPointerId) {
      setHeldPointerId(null);
    }
  }

  return {
    onPointerDown(event) {
      if (isPressingButton(event)) {
        event.currentTarget.setPointerCapture?.(event.pointerId);
        setHeldPointerId(event.pointerId);
        pressedRef.current = pressTiming === "touch";
        if (pressTiming === "touch") {
          onPress();
        }
      }
    },
    onPointerUp(event) {
      if (
        event.pointerId === heldPointerId &&
        !pressedRef.current &&
        isReleasedInside(event)
      ) {
        onPress();
      }
      stop(event);
    },
    onPointerCancel: stop,
    onLostPointerCapture: stop,
    onMouseDown: keepFocus,
    onClick: createKeyboardClickHandler(onPress),
  };
}

export function useTimedPressHandlers(
  onPress: () => void,
  pressTiming: KeyPressTiming,
): KeyPressHandlers {
  const releaseHandlers = useReleaseHandlers(onPress);
  return pressTiming === "touch"
    ? createTouchDownHandlers(onPress)
    : releaseHandlers;
}

const SETTLED_PRESS_MS = 600;

// 同じ場所にあったキーを続けて押している指が、替わって出たキーを押さないよう、間を置いた押下だけを通す。
export function useSettledPressGuard(): (
  event: ReactPointerEvent<HTMLElement>,
) => void {
  const lastPressAtRef = useRef(0);

  useLayoutEffect(() => {
    lastPressAtRef.current = performance.now();
  }, []);

  return function ignoreUnsettledPress(event) {
    const pressedAt = performance.now();
    if (pressedAt - lastPressAtRef.current < SETTLED_PRESS_MS) {
      event.stopPropagation();
    }
    lastPressAtRef.current = pressedAt;
  };
}
