import {
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";

import type {
  PegSolitaireBoard,
  PegSolitairePegs,
} from "@/games/peg-solitaire/puzzle/board";
import type { PegSolitaireAction } from "@/games/peg-solitaire/puzzle/board-operation";
import { listPegSolitaireJumpsFrom } from "@/games/peg-solitaire/puzzle/rules";
import {
  type BoardPoint,
  findDroppedHole,
  findTouchedHole,
  getCarriedPegCenter,
  getHoleCenter,
} from "@/games/peg-solitaire/ui/board/board-geometry";

/** これより動いたら、ペグを引き始めたことにする。 */
const DRAG_THRESHOLD_PX = 8;

/** ブラウザは、指やマウスを離した後に、同じ押しの click を送る。 */
const CLICK_AFTER_POINTER_MS = 700;

type Press = {
  pointerId: number;
  holeIndex: number;
  boardOrigin: BoardPoint;
  intervalPx: number;
  start: BoardPoint;
  lifted: boolean;
  dragging: boolean;
};

/** `offsetPx` は、元の穴の真ん中から、引いているペグの真ん中までのずれ。 */
export type CarriedPeg = { holeIndex: number; offsetPx: BoardPoint };

type BoardPointerOptions = {
  /** 穴が並ぶ範囲ちょうどの要素。 */
  boardRef: RefObject<HTMLElement | null>;
  board: PegSolitaireBoard;
  pegs: PegSolitairePegs;
  disabled: boolean;
  onOperate: (action: PegSolitaireAction) => void;
  /** 引いたペグを離したときに、`onOperate` より先に知らせる。 */
  onRelease: (carried: CarriedPeg) => void;
};

export function useBoardPointer({
  boardRef,
  board,
  pegs,
  disabled,
  onOperate,
  onRelease,
}: BoardPointerOptions) {
  const [carried, setCarried] = useState<CarriedPeg | null>(null);
  const pressRef = useRef<Press | null>(null);
  const lastPointerEndAtRef = useRef<number | null>(null);

  function cancel() {
    pressRef.current = null;
    setCarried(null);
  }

  const cancelByWindow = useEffectEvent(cancel);

  // 画面が隠れると、指を離した知らせが来ないことがある。
  useEffect(() => {
    function cancelWhenHidden() {
      if (document.hidden) {
        cancelByWindow();
      }
    }
    window.addEventListener("blur", cancelByWindow);
    document.addEventListener("visibilitychange", cancelWhenHidden);
    return () => {
      window.removeEventListener("blur", cancelByWindow);
      document.removeEventListener("visibilitychange", cancelWhenHidden);
    };
  }, []);

  function getPoint(
    event: ReactPointerEvent<HTMLElement>,
    { boardOrigin, intervalPx }: Pick<Press, "boardOrigin" | "intervalPx">,
  ): BoardPoint {
    return {
      x: (event.clientX - boardOrigin.x) / intervalPx,
      y: (event.clientY - boardOrigin.y) / intervalPx,
    };
  }

  function carry(press: Press, pointer: BoardPoint): CarriedPeg {
    const center = getHoleCenter(board.holes[press.holeIndex]!);
    const peg = getCarriedPegCenter(pointer, press);
    return {
      holeIndex: press.holeIndex,
      offsetPx: {
        x: (peg.x - center.x) * press.intervalPx,
        y: (peg.y - center.y) * press.intervalPx,
      },
    };
  }

  function drop(press: Press, pointer: BoardPoint) {
    const { holeIndex } = press;
    const landings = listPegSolitaireJumpsFrom(board, pegs, holeIndex).map(
      ({ to }) => to,
    );
    onRelease(carry(press, pointer));
    onOperate({
      type: "drop",
      from: holeIndex,
      to: findDroppedHole(
        board,
        landings,
        pointer,
        getCarriedPegCenter(pointer, press),
      ),
    });
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLElement>) {
    const boardElement = boardRef.current;
    if (disabled || event.button !== 0 || boardElement === null) {
      return;
    }
    const held = pressRef.current;
    const overlapping = held !== null && held.pointerId !== event.pointerId;
    if (overlapping && held.dragging) {
      return;
    }
    // 両手の親指で続けて押すと、前の指を離す前に次の指が触れる。前の穴は、その時点で押したことにする。
    if (overlapping) {
      cancel();
      onOperate({ type: "press", holeIndex: held.holeIndex });
    }
    const { left, top, width } = boardElement.getBoundingClientRect();
    const origin = {
      boardOrigin: { x: left, y: top },
      intervalPx: width / board.columnCount,
    };
    const start = getPoint(event, origin);
    const holeIndex = findTouchedHole(board, start);
    if (holeIndex === null) {
      cancel();
      return;
    }
    pressRef.current = {
      ...origin,
      pointerId: event.pointerId,
      holeIndex,
      start,
      lifted: event.pointerType !== "mouse",
      dragging: false,
    };
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLElement>) {
    const press = pressRef.current;
    if (press?.pointerId !== event.pointerId) {
      return;
    }
    // 引き始める前に盤の外へ出て離したマウスは、離した知らせが来ないまま戻ってくる。
    if (event.pointerType === "mouse" && event.buttons === 0) {
      cancel();
      return;
    }
    const pointer = getPoint(event, press);
    if (!press.dragging) {
      const movedPx =
        Math.hypot(pointer.x - press.start.x, pointer.y - press.start.y) *
        press.intervalPx;
      if (movedPx < DRAG_THRESHOLD_PX) {
        return;
      }
      press.dragging = true;
      // 押した時点で捕まえると、ブラウザが押した穴のボタンへフォーカスを移さなくなるので、引き始めてから捕まえる。
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    if (pegs[press.holeIndex]) {
      setCarried(carry(press, pointer));
    }
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLElement>) {
    // 受けない間の押しは、pointer のイベントでは知らせていないので、後に届く click に任せる。
    if (!disabled) {
      lastPointerEndAtRef.current = event.timeStamp;
    }
    const press = pressRef.current;
    if (press?.pointerId !== event.pointerId) {
      return;
    }
    cancel();
    if (disabled) {
      return;
    }
    const pointer = getPoint(event, press);
    // 押すつもりの指が滑っても、同じ穴の上で離したなら押したことにする。
    if (
      !press.dragging ||
      findTouchedHole(board, pointer) === press.holeIndex
    ) {
      onOperate({ type: "press", holeIndex: press.holeIndex });
    } else if (pegs[press.holeIndex]) {
      drop(press, pointer);
    }
  }

  function handlePointerCancel(event: ReactPointerEvent<HTMLElement>) {
    if (pressRef.current?.pointerId === event.pointerId) {
      cancel();
    }
  }

  function handleLostPointerCapture(event: ReactPointerEvent<HTMLElement>) {
    // 指の押しは始めに穴のボタンが捕まえていて、引き始めて盤が捕まえ直すときに、ボタンが手放した知らせも届く。
    if (event.target === event.currentTarget) {
      handlePointerCancel(event);
    }
  }

  return {
    carried:
      disabled || carried === null || !pegs[carried.holeIndex] ? null : carried,
    handlers: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerCancel,
      onLostPointerCapture: handleLostPointerCapture,
    },
    /** 指やマウスの押しは pointer のイベントで受け終えているので、その後に届く click を見分ける。 */
    isClickAfterPointer({
      detail,
      timeStamp,
    }: {
      detail: number;
      timeStamp: number;
    }): boolean {
      const endedAt = lastPointerEndAtRef.current;
      return (
        detail !== 0 &&
        endedAt !== null &&
        timeStamp - endedAt < CLICK_AFTER_POINTER_MS
      );
    },
  };
}
