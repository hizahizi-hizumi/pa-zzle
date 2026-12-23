import {
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";

import { useTouchTap } from "@/components/touch-tap";
import type {
  PackingPuzzleCell,
  PackingPuzzleShape,
} from "@/games/packing-puzzle/puzzle/shape";
import {
  type BoardLayout,
  type BoardPoint,
  findLandingCell,
  getCarriedPiecePoint,
  getNearestCell,
  getPieceGrip,
  isOverTray,
  type PiecePlacement,
} from "@/games/packing-puzzle/ui/board/board-geometry";
import type { CarriedPiece } from "@/games/packing-puzzle/ui/board/carried-piece";

const DRAG_THRESHOLD_PX = 8;
/** 置いたピースは、押すつもりの指がこの距離まで滑っても動かさない。 */
const PLACED_PIECE_SLIP_PX = 24;

type Press = {
  pointerId: number;
  pieceIndex: number;
  shape: PackingPuzzleShape;
  position: PackingPuzzleCell | null;
  areaOrigin: BoardPoint;
  start: BoardPoint;
  grip: BoardPoint;
  lifted: boolean;
  dragging: boolean;
};

export type PackingPuzzlePieceHandlers = {
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => void;
  onLostPointerCapture: (event: ReactPointerEvent<HTMLElement>) => void;
  onClick: (event: ReactMouseEvent<HTMLElement>) => void;
};

type PackingPuzzleInputOptions = {
  areaRef: RefObject<HTMLElement | null>;
  layout: BoardLayout;
  interactionDisabled: boolean;
  canPlace: (pieceIndex: number, cell: PackingPuzzleCell) => boolean;
  /** 枠へ置こうとしたとみなせるだけ、枠に掛かっているか。 */
  isAimedAtFrame: (pieceIndex: number, cell: PackingPuzzleCell) => boolean;
  onTapPiece: (pieceIndex: number) => void;
  /** `position` が `null` なら、手元で離した。 */
  onDropPiece: (pieceIndex: number, position: PackingPuzzleCell | null) => void;
  /** ピースを運び始めたときに `true`、放したときに `false` を知らせる。 */
  onHoldingChange: (holding: boolean) => void;
};

export function usePackingPuzzleInput({
  areaRef,
  layout,
  interactionDisabled,
  canPlace,
  isAimedAtFrame,
  onTapPiece,
  onDropPiece,
  onHoldingChange,
}: PackingPuzzleInputOptions) {
  const { getTapHandlers } = useTouchTap();
  const [carried, setCarried] = useState<CarriedPiece | null>(null);
  const [pressedPieceIndex, setPressedPieceIndex] = useState<number | null>(
    null,
  );
  const pressRef = useRef<Press | null>(null);
  // 運び終えた直後にブラウザが送る click を、タップとして受けないために使う。
  const draggedRef = useRef(false);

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

  function carry(
    { pieceIndex, shape, position, start, grip, lifted }: Press,
    pointer: BoardPoint,
  ): CarriedPiece {
    const point = getCarriedPiecePoint(layout, shape, grip, pointer, lifted);
    const slipped =
      position !== null &&
      Math.hypot(pointer.x - start.x, pointer.y - start.y) <
        PLACED_PIECE_SLIP_PX;
    return {
      pieceIndex,
      point,
      landing: slipped
        ? position
        : findLandingCell(layout, point, (cell) => canPlace(pieceIndex, cell)),
    };
  }

  /**
   * 指で運ぶピースは指の上に浮くので、いちばん下の行を狙うと指は天板に入る。
   * 見えているピースが枠に大きく掛かっていれば枠を狙ったとみなし、そうでなければ手元で離したとみなす。
   */
  function getDropCell(
    { pieceIndex }: Press,
    pointer: BoardPoint,
    { point, landing }: CarriedPiece,
  ): PackingPuzzleCell | null {
    if (landing !== null) {
      return landing;
    }
    const nearest = getNearestCell(layout, point);
    return isOverTray(layout, pointer) && !isAimedAtFrame(pieceIndex, nearest)
      ? null
      : nearest;
  }

  function cancelPress(event: ReactPointerEvent<HTMLElement>) {
    if (pressRef.current?.pointerId === event.pointerId) {
      cancel();
    }
  }

  function getPieceHandlers(
    pieceIndex: number,
    shape: PackingPuzzleShape,
    position: PackingPuzzleCell | null,
    placement: PiecePlacement,
  ): PackingPuzzlePieceHandlers {
    const tapHandlers = getTapHandlers(() => {
      if (!interactionDisabled) {
        onTapPiece(pieceIndex);
      }
    });
    return {
      onPointerDown(event) {
        if (!event.isPrimary) {
          return;
        }
        draggedRef.current = false;
        const area = areaRef.current;
        if (interactionDisabled || event.button !== 0 || area === null) {
          return;
        }
        event.currentTarget.setPointerCapture?.(event.pointerId);
        const { left, top } = area.getBoundingClientRect();
        const areaOrigin = { x: left, y: top };
        const start = getPointer(event, areaOrigin);
        pressRef.current = {
          pointerId: event.pointerId,
          pieceIndex,
          shape,
          position,
          areaOrigin,
          start,
          grip: getPieceGrip(placement, shape, start),
          lifted: event.pointerType !== "mouse",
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
        if (
          !press.dragging &&
          Math.hypot(pointer.x - press.start.x, pointer.y - press.start.y) <
            DRAG_THRESHOLD_PX
        ) {
          return;
        }
        if (!press.dragging) {
          press.dragging = true;
          onHoldingChange(true);
        }
        setCarried(carry(press, pointer));
      },
      onPointerUp(event) {
        const press = pressRef.current;
        if (press?.pointerId === event.pointerId) {
          cancel();
          if (press.dragging) {
            draggedRef.current = true;
            if (!interactionDisabled) {
              const pointer = getPointer(event, press.areaOrigin);
              onDropPiece(
                press.pieceIndex,
                getDropCell(press, pointer, carry(press, pointer)),
              );
            }
            return;
          }
        }
        tapHandlers.onPointerUp(event);
      },
      onPointerCancel: cancelPress,
      onLostPointerCapture: cancelPress,
      onClick(event) {
        // detail が 0 の click はポインターから来ないので、運んだ直後でも受ける。
        if (draggedRef.current && event.detail !== 0) {
          draggedRef.current = false;
          return;
        }
        tapHandlers.onClick(event);
      },
    };
  }

  return {
    carried: interactionDisabled ? null : carried,
    pressedPieceIndex: interactionDisabled ? null : pressedPieceIndex,
    cancelCarry: cancel,
    getPieceHandlers,
  };
}
