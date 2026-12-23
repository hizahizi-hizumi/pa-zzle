import { ArrowRight } from "lucide-react";

import type { PackingPuzzleShape } from "@/games/packing-puzzle/puzzle/shape";
import { PackingPuzzlePieceFace } from "@/games/packing-puzzle/ui/board/PackingPuzzlePieceFace";
import { figurePieceShape } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/figure-boards";
import { packingPuzzleColorStyle } from "@/games/packing-puzzle/ui/packing-puzzle-colors";

type PieceTurnFigureProps = {
  label: string;
  turnedShape: PackingPuzzleShape;
};

const FIGURE_CELL_PX = 24;

export function PieceTurnFigure({ label, turnedShape }: PieceTurnFigureProps) {
  return (
    <div
      role="img"
      aria-label={label}
      className="flex h-20 items-center gap-2"
      style={packingPuzzleColorStyle}
    >
      <PackingPuzzlePieceFace
        shape={figurePieceShape}
        cellPx={FIGURE_CELL_PX}
      />
      <ArrowRight aria-hidden="true" className="size-4 text-muted-foreground" />
      <PackingPuzzlePieceFace shape={turnedShape} cellPx={FIGURE_CELL_PX} />
    </div>
  );
}
