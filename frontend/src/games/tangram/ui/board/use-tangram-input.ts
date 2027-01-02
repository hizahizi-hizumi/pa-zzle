import {
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";

import {
  getTangramPieceShape,
  type TangramState,
} from "@/games/tangram/puzzle/board";
import type {
  DecimalPoint,
  TangramPoint,
} from "@/games/tangram/puzzle/geometry";
import {
  type BoardLayout,
  type BoardPoint,
  findPieceAt,
  getCarriedCenter,
  getPieceCenter,
  toSilhouettePoint,
} from "@/games/tangram/ui/board/board-geometry";
import type { CarriedPiece } from "@/games/tangram/ui/board/carried-piece";

const DRAG_THRESHOLD_PX = 8;
/** 置いたピースは、押すつもりの指がこの距離まで滑っても動かさない。 */
const PLACED_PIECE_SLIP_PX = 24;

type Press = {
  pointerId: number;
  pieceIndex: number;
  areaOrigin: BoardPoint;
  start: BoardPoint;
  grip: BoardPoint;
  /** 指で運ぶとき、つかんだ所から離れたいちばん長い距離。マウスでは 0 のまま。 */
  liftReachPx: number;
  dragging: boolean;
};

type TangramPointerHandlers = Record<
  | "onPointerDown"
  | "onPointerMove"
  | "onPointerUp"
  | "onPointerCancel"
  | "onLostPointerCapture",
  (event: ReactPointerEvent<HTMLElement>) => void
>;

type TangramInputOptions = {
  areaRef: RefObject<HTMLElement | null>;
  layout: BoardLayout;
  puzzleState: TangramState;
  interactionDisabled: boolean;
  findLanding: (
    pieceIndex: number,
    center: DecimalPoint,
  ) => TangramPoint | null;
  onTapPiece: (pieceIndex: number) => void;
  onDropPiece: (pieceIndex: number, center: DecimalPoint) => void;
  /** ピースを運び始めたときに `true`、放したときに `false` を知らせる。 */
  onHoldingChange: (holding: boolean) => void;
};

/**
 * 指とマウスの操作。隣り合うピースでは、受ける所を広げた小さいピースを優先して選ぶので、ピースごとのボタンではなく盤面の全体で受ける。
 */
export function useTangramInput({
  areaRef,
  layout,
  puzzleState,
  interactionDisabled,
  findLanding,
  onTapPiece,
  onDropPiece,
  onHoldingChange,
}: TangramInputOptions): {
  carried: CarriedPiece | null;
  pressedPieceIndex: number | null;
  cancelCarry: () => void;
  pointerHandlers: TangramPointerHandlers;
} {
  const [carried, setCarried] = useState<CarriedPiece | null>(null);
  const [pressedPieceIndex, setPressedPieceIndex] = useState<number | null>(
    null,
  );
  const pressRef = useRef<Press | null>(null);

  function cancel() {
    if (pressRef.current?.dragging) {
      onHoldingChange(false);
    }
    pressRef.current = null;
    setPressedPieceIndex(null);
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

  function getPointer(
    event: ReactPointerEvent<HTMLElement>,
    { x, y }: BoardPoint,
  ): BoardPoint {
    return { x: event.clientX - x, y: event.clientY - y };
  }

  function getReachPx({ start }: Press, pointer: BoardPoint): number {
    return Math.hypot(pointer.x - start.x, pointer.y - start.y);
  }

  function isSlip(press: Press, pointer: BoardPoint): boolean {
    return (
      puzzleState[press.pieceIndex]!.position !== null &&
      getReachPx(press, pointer) < PLACED_PIECE_SLIP_PX
    );
  }

  function carry(press: Press, pointer: BoardPoint): CarriedPiece {
    const { pieceIndex, grip, liftReachPx } = press;
    const center = getCarriedCenter(
      layout,
      getTangramPieceShape(puzzleState, pieceIndex),
      grip,
      pointer,
      liftReachPx,
    );
    return {
      pieceIndex,
      center,
      landing: isSlip(press, pointer)
        ? puzzleState[pieceIndex]!.position
        : findLanding(pieceIndex, toSilhouettePoint(layout, center)),
    };
  }

  function cancelPress(event: ReactPointerEvent<HTMLElement>) {
    if (pressRef.current?.pointerId === event.pointerId) {
      cancel();
    }
  }

  const pointerHandlers: TangramPointerHandlers = {
    onPointerDown(event) {
      const area = areaRef.current;
      if (
        interactionDisabled ||
        !event.isPrimary ||
        event.button !== 0 ||
        area === null
      ) {
        return;
      }
      const { left, top } = area.getBoundingClientRect();
      const areaOrigin = { x: left, y: top };
      const start = getPointer(event, areaOrigin);
      const pieceIndex = findPieceAt(layout, puzzleState, start);
      const center =
        pieceIndex === null
          ? null
          : getPieceCenter(layout, puzzleState, pieceIndex);
      if (pieceIndex === null || center === null) {
        return;
      }
      event.currentTarget.setPointerCapture?.(event.pointerId);
      pressRef.current = {
        pointerId: event.pointerId,
        pieceIndex,
        areaOrigin,
        start,
        grip: { x: start.x - center.x, y: start.y - center.y },
        liftReachPx: 0,
        dragging: false,
      };
      setPressedPieceIndex(pieceIndex);
    },
    onPointerMove(event) {
      const press = pressRef.current;
      if (press?.pointerId !== event.pointerId) {
        return;
      }
      const pointer = getPointer(event, press.areaOrigin);
      const reachPx = getReachPx(press, pointer);
      if (!press.dragging) {
        if (reachPx < DRAG_THRESHOLD_PX) {
          return;
        }
        press.dragging = true;
        onHoldingChange(true);
      }
      if (event.pointerType !== "mouse") {
        press.liftReachPx = Math.max(press.liftReachPx, reachPx);
      }
      setCarried(carry(press, pointer));
    },
    onPointerUp(event) {
      const press = pressRef.current;
      if (press?.pointerId !== event.pointerId) {
        return;
      }
      cancel();
      if (interactionDisabled) {
        return;
      }
      if (!press.dragging) {
        onTapPiece(press.pieceIndex);
        return;
      }
      const pointer = getPointer(event, press.areaOrigin);
      if (!isSlip(press, pointer)) {
        onDropPiece(
          press.pieceIndex,
          toSilhouettePoint(layout, carry(press, pointer).center),
        );
      }
    },
    onPointerCancel: cancelPress,
    onLostPointerCapture: cancelPress,
  };

  return {
    carried: interactionDisabled ? null : carried,
    pressedPieceIndex: interactionDisabled ? null : pressedPieceIndex,
    cancelCarry: cancel,
    pointerHandlers,
  };
}
