import {
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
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
  getDraggedPiecePoint,
  getNearestCell,
  getPieceGrip,
  type PiecePlacement,
} from "@/games/packing-puzzle/ui/board/board-geometry";

const DRAG_THRESHOLD_PX = 8;

/** `point` は運んでいるピースの外接する四角の左上。 */
export type PackingPuzzleDrag = {
  pieceIndex: number;
  point: BoardPoint;
};

type Press = {
  pointerId: number;
  pieceIndex: number;
  areaOrigin: BoardPoint;
  start: BoardPoint;
  grip: BoardPoint;
  dragging: boolean;
};

export type PackingPuzzlePieceHandlers = {
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => void;
  onClick: (event: ReactMouseEvent<HTMLElement>) => void;
};

type PackingPuzzleInputOptions = {
  areaRef: RefObject<HTMLElement | null>;
  layout: BoardLayout;
  interactionDisabled: boolean;
  onTapPiece: (pieceIndex: number) => void;
  onDropPiece: (pieceIndex: number, position: PackingPuzzleCell) => void;
};

export function usePackingPuzzleInput({
  areaRef,
  layout,
  interactionDisabled,
  onTapPiece,
  onDropPiece,
}: PackingPuzzleInputOptions) {
  const { getTapHandlers } = useTouchTap();
  const [drag, setDrag] = useState<PackingPuzzleDrag | null>(null);
  const pressRef = useRef<Press | null>(null);
  // 運び終えた直後にブラウザが送る click を、タップとして受けないために使う。
  const draggedRef = useRef(false);

  function getPoint(
    event: ReactPointerEvent<HTMLElement>,
    { x, y }: BoardPoint,
  ): BoardPoint {
    return { x: event.clientX - x, y: event.clientY - y };
  }

  function getPieceHandlers(
    pieceIndex: number,
    shape: PackingPuzzleShape,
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
        const start = getPoint(event, areaOrigin);
        pressRef.current = {
          pointerId: event.pointerId,
          pieceIndex,
          areaOrigin,
          start,
          grip: getPieceGrip(placement, shape, start),
          dragging: false,
        };
      },
      onPointerMove(event) {
        const press = pressRef.current;
        if (press?.pointerId !== event.pointerId) {
          return;
        }
        const point = getPoint(event, press.areaOrigin);
        if (
          !press.dragging &&
          Math.hypot(point.x - press.start.x, point.y - press.start.y) <
            DRAG_THRESHOLD_PX
        ) {
          return;
        }
        press.dragging = true;
        setDrag({
          pieceIndex: press.pieceIndex,
          point: getDraggedPiecePoint(layout, press.grip, point),
        });
      },
      onPointerUp(event) {
        const press = pressRef.current;
        if (press?.pointerId === event.pointerId) {
          pressRef.current = null;
          if (press.dragging) {
            draggedRef.current = true;
            setDrag(null);
            if (!interactionDisabled) {
              const point = getDraggedPiecePoint(
                layout,
                press.grip,
                getPoint(event, press.areaOrigin),
              );
              onDropPiece(press.pieceIndex, getNearestCell(layout, point));
            }
            return;
          }
        }
        tapHandlers.onPointerUp(event);
      },
      onPointerCancel(event) {
        if (pressRef.current?.pointerId === event.pointerId) {
          pressRef.current = null;
          setDrag(null);
        }
      },
      onClick(event) {
        // detail が 0 の click はキーボードから来るので、運んだ直後でも受ける。
        if (draggedRef.current && event.detail !== 0) {
          draggedRef.current = false;
          return;
        }
        tapHandlers.onClick(event);
      },
    };
  }

  return { drag: interactionDisabled ? null : drag, getPieceHandlers };
}
