import { useState } from "react";

import type {
  HakoiriMusumeLayout,
  HakoiriMusumePiece,
} from "@/games/hakoiri-musume/puzzle/board";
import type { HakoiriMusumeDirection } from "@/games/hakoiri-musume/puzzle/rules";
import { HakoiriMusumeBoard } from "@/games/hakoiri-musume/ui/board/HakoiriMusumeBoard";
import type {
  HakoiriMusumeDirectionMark,
  HakoiriMusumeExampleHint,
} from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/example-board";
import { getHakoiriMusumeFigureBoxAttributes } from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/figure-size";
import { DirectionMark } from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/HowToPlayBoard/DirectionMark";
import { MoveHint } from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/HowToPlayBoard/MoveHint";

type HowToPlayBoardProps = {
  layout: HakoiriMusumeLayout;
  pieces: readonly HakoiriMusumePiece[];
  clearing: boolean;
  /** 渡さない盤面は、触っても動かない。 */
  onMovePiece?: (
    pieceIndex: number,
    directions: readonly HakoiriMusumeDirection[],
  ) => void;
  onClearAnimationComplete?: () => void;
  hint?: HakoiriMusumeExampleHint | null;
  marks?: readonly HakoiriMusumeDirectionMark[];
  /** この番号の駒の上だけで、指のスクロールを止める。 */
  touchLockPieceIndices?: readonly number[];
  stepDurationMs?: number;
};

const noPieces: readonly number[] = [];

function ignoreBoardEvent() {}

export function HowToPlayBoard({
  layout,
  pieces,
  clearing,
  onMovePiece,
  onClearAnimationComplete = ignoreBoardEvent,
  hint = null,
  marks = [],
  touchLockPieceIndices = noPieces,
  stepDurationMs,
}: HowToPlayBoardProps) {
  const [holding, setHolding] = useState(false);

  return (
    <div
      className="relative isolate shrink-0"
      {...getHakoiriMusumeFigureBoxAttributes(layout)}
    >
      <HakoiriMusumeBoard
        layout={layout}
        pieces={pieces}
        clearing={clearing}
        interactionDisabled={onMovePiece === undefined || clearing}
        onMovePiece={onMovePiece ?? ignoreBoardEvent}
        onClearAnimationComplete={onClearAnimationComplete}
        touchLockPieceIndices={touchLockPieceIndices}
        onHoldingChange={setHolding}
        stepDurationMs={stepDurationMs}
      />
      {/* 駒は指へ寄って動くので、なぞっている間は、マスに置いた手がかりと札が駒とずれないように隠す。 */}
      {holding ? null : (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20"
        >
          {marks.map((mark) => (
            <DirectionMark
              key={mark.direction}
              layout={layout}
              state={{ pieces }}
              mark={mark}
            />
          ))}
          {hint === null ? null : (
            <MoveHint
              layout={layout}
              state={{ pieces }}
              hint={hint}
              reach={marks.length > 0 ? "piece-edge" : "destination"}
            />
          )}
        </span>
      )}
    </div>
  );
}
