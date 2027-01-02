import {
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useRef,
  useState,
} from "react";

import {
  isSameMatchstickPlace,
  type MatchstickBoard,
  type MatchstickPlace,
} from "@/games/matchstick/puzzle/board";
import type { MatchstickPuzzle } from "@/games/matchstick/puzzle/moves";
import { canLiftMatchstick } from "@/games/matchstick/puzzle/moves";
import {
  type BoardPoint,
  getBoardFrame,
} from "@/games/matchstick/ui/board/board-geometry";
import {
  findDropPlace,
  findLiftedPress,
  findPressedStick,
} from "@/games/matchstick/ui/board/press-target";

export type MatchstickDrag = {
  stick: MatchstickPlace;
  /** 引っ張っている棒の中心。 */
  center: BoardPoint;
  /** 今離したら置く場所。 */
  dropPlace: MatchstickPlace | null;
};

type Press = {
  pointerId: number;
  clientX: number;
  clientY: number;
  byMouse: boolean;
  /** 縦に動かした指で、画面を送る所から始めたか。 */
  scrollable: boolean;
  /** 押すつもりの指のぶれより大きく動かしたか。 */
  movedFar: boolean;
  drag:
    | { kind: "waiting" }
    | { kind: "refused" }
    | { kind: "dragging"; stick: MatchstickPlace };
};

const DRAG_THRESHOLD_PX = 8;
/** 押すつもりの指のぶれとみなす距離。ここまでは、どこで離しても棒を持ったままにする。 */
const PRESS_WOBBLE_PX = 16;
/**
 * 引っ張る棒の中心を、指より上に見せる高さ。高いほど見やすいが、指で合わせる人と棒で合わせる人の狙いが離れる。
 * いちばん小さい盤でも、「−」の下の置き場所に指を重ねて離したときに、上の置き場所に入らないいちばん高い値にする。
 */
const TOUCH_DRAG_LIFT_PX = 24;
/** 指がここまで離れる間に、だんだん高く見せる。高くなる速さを指より遅くし、下へ引っ張っても棒が上へ動かないようにする。 */
const TOUCH_DRAG_LIFT_DISTANCE_PX = 48;

function measureDistance(
  press: Pick<Press, "clientX" | "clientY">,
  clientX: number,
  clientY: number,
): number {
  return Math.hypot(clientX - press.clientX, clientY - press.clientY);
}

type MatchstickPointerInputOptions = {
  puzzle: MatchstickPuzzle;
  board: MatchstickBoard;
  liftedStick: MatchstickPlace | null;
  interactionDisabled: boolean;
  /** 渡すと、この棒のほかは引っ張り始めない。 */
  onlyDraggableStick: MatchstickPlace | null;
  /** 縦に動かした指で、棒を引っ張らずに画面を送る所か。 */
  isScrollable: (target: EventTarget) => boolean;
  /** `getBoardFrame` の外枠と同じ範囲を占める要素。 */
  frameRef: RefObject<HTMLElement | null>;
  onLiftStick: (stick: MatchstickPlace) => void;
  onReleaseStick: () => void;
  onMoveStick: (stick: MatchstickPlace, destination: MatchstickPlace) => void;
  onPressTarget: (target: MatchstickPlace, byMouse: boolean) => void;
};

export function useMatchstickPointerInput({
  puzzle,
  board,
  liftedStick,
  interactionDisabled,
  onlyDraggableStick,
  isScrollable,
  frameRef,
  onLiftStick,
  onReleaseStick,
  onMoveStick,
  onPressTarget,
}: MatchstickPointerInputOptions) {
  const scene = { startBoard: puzzle.startBoard, board, liftedStick };
  const pressRef = useRef<Press | null>(null);
  const [drag, setDrag] = useState<MatchstickDrag | null>(null);

  function toBoardPoint(
    clientX: number,
    clientY: number,
  ): { point: BoardPoint; pixelsPerUnit: number } {
    const frame = getBoardFrame(board);
    const rect = frameRef.current?.getBoundingClientRect();
    const pixelsPerUnit = (rect?.width ?? 0) / frame.width;
    return {
      point: {
        x: frame.x + (clientX - (rect?.left ?? 0)) / pixelsPerUnit,
        y: frame.y + (clientY - (rect?.top ?? 0)) / pixelsPerUnit,
      },
      pixelsPerUnit,
    };
  }

  function pressBoard({ clientX, clientY, byMouse }: Press): void {
    const { point, pixelsPerUnit } = toBoardPoint(clientX, clientY);
    if (liftedStick === null) {
      const stick = findPressedStick(scene, point, pixelsPerUnit);
      if (stick !== null) {
        onLiftStick(stick);
        onPressTarget(stick, byMouse);
      }
      return;
    }
    const press = findLiftedPress(scene, liftedStick, point, pixelsPerUnit);
    switch (press.kind) {
      case "place":
        onMoveStick(liftedStick, press.place);
        onPressTarget(press.place, byMouse);
        return;
      case "switch":
        onLiftStick(press.stick);
        onPressTarget(press.stick, byMouse);
        return;
      case "release":
        onReleaseStick();
        onPressTarget(liftedStick, byMouse);
        return;
    }
  }

  /** 引っ張り始めた所にある棒。棒を持っていれば、ほかの棒の上から引っ張り始めない限り、持っている棒。 */
  function findDraggedStick({
    clientX,
    clientY,
  }: Press): MatchstickPlace | null {
    const { point, pixelsPerUnit } = toBoardPoint(clientX, clientY);
    if (liftedStick === null) {
      return findPressedStick(scene, point, pixelsPerUnit);
    }
    const press = findLiftedPress(scene, liftedStick, point, pixelsPerUnit);
    return press.kind === "switch" ? press.stick : liftedStick;
  }

  function startDrag(press: Press): Press["drag"] {
    const stick = findDraggedStick(press);
    if (stick === null) {
      return { kind: "refused" };
    }
    if (liftedStick === null || !isSameMatchstickPlace(stick, liftedStick)) {
      onLiftStick(stick);
    }
    const draggable =
      onlyDraggableStick === null ||
      isSameMatchstickPlace(stick, onlyDraggableStick);
    return draggable && canLiftMatchstick(puzzle, board, stick)
      ? { kind: "dragging", stick }
      : { kind: "refused" };
  }

  function createDrag(
    press: Press,
    stick: MatchstickPlace,
    clientX: number,
    clientY: number,
  ): MatchstickDrag {
    const liftPx = press.byMouse
      ? 0
      : TOUCH_DRAG_LIFT_PX *
        Math.min(
          1,
          measureDistance(press, clientX, clientY) /
            TOUCH_DRAG_LIFT_DISTANCE_PX,
        );
    const { point: center, pixelsPerUnit } = toBoardPoint(
      clientX,
      clientY - liftPx,
    );
    // 指を置き場所に合わせる人と、棒を合わせる人のどちらも狙った所に置けるよう、指と棒の真ん中で選ぶ。
    const { point: aim } = toBoardPoint(clientX, clientY - liftPx / 2);
    return {
      stick,
      center,
      dropPlace: press.movedFar
        ? findDropPlace(scene, stick, aim, pixelsPerUnit)
        : stick,
    };
  }

  function drop(
    { stick, dropPlace }: MatchstickDrag,
    { movedFar, byMouse }: Press,
  ): void {
    if (dropPlace === null || isSameMatchstickPlace(stick, dropPlace)) {
      if (movedFar) {
        onReleaseStick();
      }
      onPressTarget(stick, byMouse);
      return;
    }
    onMoveStick(stick, dropPlace);
    onPressTarget(dropPlace, byMouse);
  }

  return {
    drag: interactionDisabled ? null : drag,
    handlers: {
      onPointerDown(event: ReactPointerEvent<HTMLElement>): void {
        if (interactionDisabled || !event.isPrimary || event.button !== 0) {
          return;
        }
        event.currentTarget.setPointerCapture?.(event.pointerId);
        pressRef.current = {
          pointerId: event.pointerId,
          clientX: event.clientX,
          clientY: event.clientY,
          byMouse: event.pointerType === "mouse",
          scrollable:
            event.pointerType !== "mouse" && isScrollable(event.target),
          movedFar: false,
          drag: { kind: "waiting" },
        };
      },
      onPointerMove(event: ReactPointerEvent<HTMLElement>): void {
        const press = pressRef.current;
        if (interactionDisabled || press?.pointerId !== event.pointerId) {
          return;
        }
        const distance = measureDistance(press, event.clientX, event.clientY);
        press.movedFar ||= distance > PRESS_WOBBLE_PX;
        if (press.drag.kind === "waiting" && distance >= DRAG_THRESHOLD_PX) {
          const scrolling =
            press.scrollable &&
            Math.abs(event.clientY - press.clientY) >
              Math.abs(event.clientX - press.clientX);
          press.drag = scrolling ? { kind: "refused" } : startDrag(press);
        }
        if (press.drag.kind === "dragging") {
          setDrag(
            createDrag(press, press.drag.stick, event.clientX, event.clientY),
          );
        }
      },
      onPointerUp(event: ReactPointerEvent<HTMLElement>): void {
        const press = pressRef.current;
        if (press?.pointerId !== event.pointerId) {
          return;
        }
        pressRef.current = null;
        setDrag(null);
        if (interactionDisabled) {
          return;
        }
        if (press.drag.kind === "waiting") {
          pressBoard(press);
        } else if (press.drag.kind === "dragging") {
          drop(
            createDrag(press, press.drag.stick, event.clientX, event.clientY),
            press,
          );
        }
      },
      onPointerCancel(event: ReactPointerEvent<HTMLElement>): void {
        const press = pressRef.current;
        if (press?.pointerId !== event.pointerId) {
          return;
        }
        pressRef.current = null;
        setDrag(null);
        if (press.drag.kind === "dragging") {
          onReleaseStick();
        }
      },
    },
  };
}
