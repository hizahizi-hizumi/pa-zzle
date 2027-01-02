import { TutorialCue } from "@/components/TutorialCue";
import {
  getTangramPieceShape,
  type TangramState,
} from "@/games/tangram/puzzle/board";
import type { TangramTutorialGuide } from "@/games/tangram/tutorial/tutorial";
import {
  type BoardLayout,
  type BoardRect,
  getPieceBounds,
  getPieceCenter,
} from "@/games/tangram/ui/board/board-geometry";

type OperationCueProps = {
  layout: BoardLayout;
  puzzleState: TangramState;
  operation: NonNullable<TangramTutorialGuide["operation"]>;
  recallId: number | null;
};

const FLIP_BUTTON_SIZE_PX = 48;
/** 下から指す指の先が、押せる四角の内側に入る深さ。 */
const FINGERTIP_INSET_PX = 10;

function getCuedRect(
  layout: BoardLayout,
  state: TangramState,
  { pieceIndex, gesture }: OperationCueProps["operation"],
): BoardRect | null {
  if (gesture === "flip") {
    const { flipButton } = layout;
    return flipButton === null
      ? null
      : {
          x: flipButton.x - FLIP_BUTTON_SIZE_PX / 2,
          y: flipButton.y - FLIP_BUTTON_SIZE_PX / 2,
          width: FLIP_BUTTON_SIZE_PX,
          height: FLIP_BUTTON_SIZE_PX - FINGERTIP_INSET_PX,
        };
  }
  const slot = layout.traySlots[pieceIndex];
  if (
    gesture === "press" &&
    state[pieceIndex]!.position === null &&
    slot !== undefined
  ) {
    return {
      x: slot.x,
      y: slot.y,
      width: slot.size,
      height: slot.size - FINGERTIP_INSET_PX,
    };
  }
  const center = getPieceCenter(layout, state, pieceIndex);
  return center === null
    ? null
    : getPieceBounds(layout, getTangramPieceShape(state, pieceIndex), center);
}

/** 次に押すか運ぶピースか、押すボタンを指す。 */
export function OperationCue({
  layout,
  puzzleState,
  operation,
  recallId,
}: OperationCueProps) {
  const rect = getCuedRect(layout, puzzleState, operation);
  if (rect === null) {
    return null;
  }
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute z-10"
      style={{
        left: rect.x,
        top: rect.y,
        width: rect.width,
        height: rect.height,
      }}
    >
      <TutorialCue
        kind="pointer"
        placement={operation.gesture === "carry" ? "center" : "below"}
        outlined={false}
        swipe={operation.gesture === "carry" ? "up" : undefined}
        recallId={recallId}
        ground="light"
      />
    </span>
  );
}
