import { ArrowRight } from "lucide-react";

import type { PackingPuzzleShape } from "@/games/packing-puzzle/puzzle/shape";
import { PackingPuzzleCookie } from "@/games/packing-puzzle/ui/board/PackingPuzzleCookie";
import { figurePieceShape } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/figure-boards";
import {
  packingPuzzleColorStyle,
  plainStrawberryIcing,
} from "@/games/packing-puzzle/ui/packing-puzzle-colors";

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
      <PackingPuzzleCookie
        shape={figurePieceShape}
        cellPx={FIGURE_CELL_PX}
        icing={plainStrawberryIcing}
      />
      <ArrowRight aria-hidden="true" className="size-4 text-muted-foreground" />
      <PackingPuzzleCookie
        shape={turnedShape}
        cellPx={FIGURE_CELL_PX}
        icing={plainStrawberryIcing}
      />
    </div>
  );
}
