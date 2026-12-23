import type { TentsPlacement } from "@/games/tents/puzzle/board";
import { TentsCellFace } from "@/games/tents/ui/board/TentsCellFace";
import { campColorStyle } from "@/games/tents/ui/camp-colors";

type CellFigureProps = {
  placement: TentsPlacement;
  label: string;
};

/** 押すたびに変わる順を見せる、1マスだけの図。 */
export function CellFigure({ placement, label }: CellFigureProps) {
  return (
    <span
      role="img"
      aria-label={label}
      className="relative block size-14 border-2 border-(--camp-frame)"
      style={campColorStyle}
    >
      <TentsCellFace view={{ square: "ground", placement, violations: [] }} />
    </span>
  );
}
