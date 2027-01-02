import {
  type PointerEvent as ReactPointerEvent,
  useRef,
  useState,
} from "react";

import {
  findRopeAtHole,
  type RopeUntangleBoard,
  type RopeUntangleRopes,
} from "@/games/rope-untangle/puzzle/board";
import {
  ROPE_UNTANGLE_BOARD_HEIGHT,
  ROPE_UNTANGLE_BOARD_WIDTH,
  type RopeUntanglePoint,
} from "@/games/rope-untangle/puzzle/board-geometry";
import { findRopeEndBlock } from "@/games/rope-untangle/puzzle/rules";
import { findPointedHole } from "@/games/rope-untangle/ui/board/pointed-hole";

const CARRY_THRESHOLD_PX = 8;

/** 指で画面を送れないようにする範囲。`ends` では、端の上から始めた指だけを盤が受け、ほかの所から始めた指は画面を送る。 */
export type RopeUntangleTouchScrollLock = "board" | "ends";

const TOUCH_LOCK_ATTRIBUTE = "data-touch-scroll-lock";

/** 指で画面を送れないようにする所に付ける印。 */
export const touchLockAttributes = { [TOUCH_LOCK_ATTRIBUTE]: "" };

export function isTouchLockTarget(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest(`[${TOUCH_LOCK_ATTRIBUTE}]`) !== null
  );
}

/** 端を運んでいる指の、いちばん新しい所。 */
export type RopeUntangleCarry = {
  fromHole: number;
  point: RopeUntanglePoint;
};

type HeldPointer = {
  pointerId: number;
  hole: number;
  clientX: number;
  clientY: number;
  carriable: boolean;
  carrying: boolean;
};

/** 画面を送るかもしれず、離すまで押したとみなさない指。 */
type PendingTouch = { pointerId: number; hole: number | null };

type BoardInputOptions = {
  board: RopeUntangleBoard;
  ropes: RopeUntangleRopes;
  interactionDisabled: boolean;
  touchScrollLock: RopeUntangleTouchScrollLock;
  onPressHole: (hole: number) => void;
  /** マウスのボタンを、穴の上で押し下げた。 */
  onMouseDownHole: (hole: number) => void;
  /** どの穴からも離れた所を押した。 */
  onPressGround: () => void;
  onDropEnd: (fromHole: number, toHole: number | null) => void;
  onCarryChange: (hole: number | null) => void;
};

function toBoardPoint(
  event: ReactPointerEvent<HTMLElement>,
): RopeUntanglePoint {
  const rect = event.currentTarget.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * ROPE_UNTANGLE_BOARD_WIDTH,
    y: ((event.clientY - rect.top) / rect.height) * ROPE_UNTANGLE_BOARD_HEIGHT,
  };
}

/** 盤の1要素で指とマウスを受け、端を運ぶ操作と、穴を押す操作に分ける。 */
export function useBoardInput({
  board,
  ropes,
  interactionDisabled,
  touchScrollLock,
  onPressHole,
  onMouseDownHole,
  onPressGround,
  onDropEnd,
  onCarryChange,
}: BoardInputOptions) {
  const heldRef = useRef<HeldPointer | null>(null);
  const pendingTouchRef = useRef<PendingTouch | null>(null);
  const [carry, setCarry] = useState<RopeUntangleCarry | null>(null);
  const [holdsBlockedEnd, setHoldsBlockedEnd] = useState(false);

  function readPointedHole(event: ReactPointerEvent<HTMLElement>) {
    return findPointedHole(board.holeCount, toBoardPoint(event));
  }

  function takePendingTouch(
    event: ReactPointerEvent<HTMLElement>,
  ): PendingTouch | null {
    const pending = pendingTouchRef.current;
    if (pending?.pointerId !== event.pointerId) {
      return null;
    }
    pendingTouchRef.current = null;
    return pending;
  }

  function release(event: ReactPointerEvent<HTMLElement>): HeldPointer | null {
    const held = heldRef.current;
    if (held?.pointerId !== event.pointerId) {
      return null;
    }
    heldRef.current = null;
    if (held.carrying) {
      onCarryChange(null);
    }
    setCarry(null);
    setHoldsBlockedEnd(false);
    return held;
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLElement>) {
    const isMainButton = event.pointerType !== "mouse" || event.button === 0;
    if (
      interactionDisabled ||
      !event.isPrimary ||
      !isMainButton ||
      heldRef.current !== null
    ) {
      return;
    }
    const hole = readPointedHole(event);
    if (
      event.pointerType === "touch" &&
      touchScrollLock === "ends" &&
      !isTouchLockTarget(event.target)
    ) {
      pendingTouchRef.current = { pointerId: event.pointerId, hole };
      return;
    }
    if (hole === null) {
      onPressGround();
      return;
    }
    // マウスの選択やドラッグを始めない。フォーカスも移らなくなるので、自分で移してもらう。
    event.preventDefault();
    if (event.pointerType === "mouse") {
      onMouseDownHole(hole);
    }
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const blocked = findRopeEndBlock(board, ropes, hole) !== null;
    heldRef.current = {
      pointerId: event.pointerId,
      hole,
      clientX: event.clientX,
      clientY: event.clientY,
      carriable: !blocked && findRopeAtHole(ropes, hole) !== null,
      carrying: false,
    };
    // 動かせない端は、押しても運ぼうとしても同じことを知らせるので、どちらになるかを待たない。
    if (blocked) {
      setHoldsBlockedEnd(true);
      onPressHole(hole);
    }
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLElement>) {
    const held = heldRef.current;
    if (held?.pointerId !== event.pointerId || !held.carriable) {
      return;
    }
    if (
      !held.carrying &&
      Math.hypot(event.clientX - held.clientX, event.clientY - held.clientY) >=
        CARRY_THRESHOLD_PX
    ) {
      held.carrying = true;
      onCarryChange(held.hole);
    }
    if (held.carrying) {
      setCarry({ fromHole: held.hole, point: toBoardPoint(event) });
    }
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLElement>) {
    const pending = takePendingTouch(event);
    if (pending !== null) {
      if (pending.hole === null) {
        onPressGround();
      } else if (readPointedHole(event) === pending.hole) {
        onPressHole(pending.hole);
      }
      return;
    }
    const held = release(event);
    if (held === null) {
      return;
    }
    const hole = readPointedHole(event);
    if (held.carrying) {
      onDropEnd(held.hole, hole);
    } else if (
      hole === held.hole &&
      findRopeEndBlock(board, ropes, hole) === null
    ) {
      onPressHole(hole);
    }
  }

  // 画面を送り始めると、ブラウザが指を取って pointercancel を送る。
  function handlePointerCancel(event: ReactPointerEvent<HTMLElement>) {
    takePendingTouch(event);
    release(event);
  }

  return {
    carry: interactionDisabled ? null : carry,
    holdsBlockedEnd,
    handlers: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerCancel,
      onLostPointerCapture: release,
    },
  };
}
