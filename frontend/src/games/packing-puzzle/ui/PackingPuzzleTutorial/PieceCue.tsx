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
  return (
    <span
      data-cued-piece={pieceIndex}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10"
    >
      {outlined && (
        <span
          className="absolute"
          style={getRectStyle(
            slot === undefined
              ? core
              : { x: slot.x, y: slot.y, width: slot.size, height: slot.size },
          )}
        >
          <TutorialCue kind="mark" recallId={recallId} ground="light" />
        </span>
      )}
      <span className="absolute" style={getRectStyle(core)}>
        <TutorialCue
          kind="pointer"
          placement="center"
          outlined={false}
          swipe={gesture === "carry" ? "up" : undefined}
          recallId={recallId}
          ground="light"
        />
      </span>
    </span>
  );
}
