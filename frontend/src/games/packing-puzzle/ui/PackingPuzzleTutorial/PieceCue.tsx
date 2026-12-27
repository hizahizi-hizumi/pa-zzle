import type { CSSProperties } from "react";

import { TutorialCue } from "@/components/TutorialCue";
import type { PackingPuzzleState } from "@/games/packing-puzzle/puzzle/board";
import { getPackingPuzzlePieceShape } from "@/games/packing-puzzle/puzzle/rules";
import {
  type PackingPuzzleTutorialGuide,
  packingPuzzleTutorialBoard,
} from "@/games/packing-puzzle/tutorial/tutorial";
import {
  type BoardLayout,
  type BoardRect,
  getPieceCoreRect,
  getPiecePlacement,
} from "@/games/packing-puzzle/ui/board/board-geometry";

type PieceCueProps = {
  layout: BoardLayout;
  puzzleState: PackingPuzzleState;
  pieceIndex: number;
  gesture: PackingPuzzleTutorialGuide["gesture"];
  /** 着く所を囲む印が無いときに、ピースの側を囲む。 */
  outlined: boolean;
  recallId: number | null;
};

/** 下から指す指の先が、押せる四角の内側に入る深さ。 */
const FINGERTIP_INSET_PX = 10;

function getRectStyle({ x, y, width, height }: BoardRect): CSSProperties {
  return { left: x, top: y, width, height };
}

/** 次に押すか運ぶピースを指す。 */
export function PieceCue({
  layout,
  puzzleState,
  pieceIndex,
  gesture,
  outlined,
  recallId,
}: PieceCueProps) {
  const position = puzzleState[pieceIndex]?.position ?? null;
  const shape = getPackingPuzzlePieceShape(
    packingPuzzleTutorialBoard,
    puzzleState,
    pieceIndex,
  );
  const placement = getPiecePlacement(layout, shape, pieceIndex, position);
  if (placement === null) {
    return null;
  }
  const core = getPieceCoreRect(placement, shape);
  const slot = position === null ? layout.traySlots[pieceIndex] : undefined;
  const slotRect =
    slot === undefined
      ? null
      : { x: slot.x, y: slot.y, width: slot.size, height: slot.size };
  // 手元では四角のどこでも押せるので、見比べるピースの形を隠さないよう、四角の下の端を指す。
  const pressedRect =
    slotRect !== null && gesture === "press"
      ? { ...slotRect, height: slotRect.height - FINGERTIP_INSET_PX }
      : null;
  return (
    <span
      data-cued-piece={pieceIndex}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10"
    >
      {/* 置いたピースは、盤面の中で浮かび上がらせて示す。 */}
      {outlined && slotRect !== null && (
        <span className="absolute" style={getRectStyle(slotRect)}>
          <TutorialCue kind="mark" recallId={recallId} ground="light" />
        </span>
      )}
      <span className="absolute" style={getRectStyle(pressedRect ?? core)}>
        <TutorialCue
          kind="pointer"
          placement={pressedRect === null ? "center" : "below"}
          outlined={false}
          swipe={gesture === "carry" ? "up" : undefined}
          recallId={recallId}
          ground="light"
        />
      </span>
    </span>
  );
}
