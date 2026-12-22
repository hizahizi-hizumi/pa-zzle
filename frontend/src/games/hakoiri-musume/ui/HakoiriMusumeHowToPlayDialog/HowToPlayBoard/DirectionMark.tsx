import { HowToPlayVerdictMark } from "@/components/HowToPlayVerdictMark";
import {
  getHakoiriMusumeCellPosition,
  type HakoiriMusumeLayout,
  hakoiriMusumePieceShapes,
} from "@/games/hakoiri-musume/puzzle/board";
import { hakoiriMusumeStepByDirection } from "@/games/hakoiri-musume/puzzle/rules";
import type { HakoiriMusumeState } from "@/games/hakoiri-musume/puzzle/state";
import {
  BOX_RIM_CELLS,
  getBoxExtent,
} from "@/games/hakoiri-musume/ui/board/board-geometry";
import type { HakoiriMusumeDirectionMark } from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/example-board";

type DirectionMarkProps = {
  layout: HakoiriMusumeLayout;
  state: HakoiriMusumeState;
  mark: HakoiriMusumeDirectionMark;
};

/** 駒の縁から札の真ん中までの長さ（マス幅に対する割合）。どの駒の札かが分かるよう縁に寄せ、手がかりの矢印の先には掛けない。 */
const MARK_DISTANCE_CELLS = 0.3;

export function DirectionMark({ layout, state, mark }: DirectionMarkProps) {
  const extent = getBoxExtent(layout);
  const piece = state.pieces[mark.pieceIndex]!;
  const { row, column } = getHakoiriMusumeCellPosition(layout, piece.cell);
  const shape = hakoiriMusumePieceShapes[piece.kind];
  const step = hakoiriMusumeStepByDirection[mark.direction];
  const x =
    BOX_RIM_CELLS +
    column +
    shape.columns / 2 +
    step.column * (shape.columns / 2 + MARK_DISTANCE_CELLS);
  const y =
    BOX_RIM_CELLS +
    row +
    shape.rows / 2 +
    step.row * (shape.rows / 2 + MARK_DISTANCE_CELLS);
  return (
    <span
      data-testid="direction-mark"
      data-mark-direction={mark.direction}
      data-allowed={mark.allowed}
      className="absolute flex size-[max(16px,calc(var(--hakoiri-musume-figure-cell)*0.36))] -translate-1/2"
      style={{
        left: `${(x / extent.width) * 100}%`,
        top: `${(y / extent.height) * 100}%`,
      }}
    >
      <HowToPlayVerdictMark
        verdict={mark.allowed ? "allowed" : "disallowed"}
        placement="board-tag"
      />
    </span>
  );
}
