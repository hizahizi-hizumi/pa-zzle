import {
  getHakoiriMusumeCellPosition,
  type HakoiriMusumeLayout,
  type HakoiriMusumePiece,
  hakoiriMusumePieceShapes,
} from "@/games/hakoiri-musume/puzzle/board";
import {
  getBoxExtent,
  getPieceRect,
  toBoxStyle,
} from "@/games/hakoiri-musume/ui/board/board-geometry";
import { HakoiriMusumeBox } from "@/games/hakoiri-musume/ui/board/HakoiriMusumeBox";
import { HakoiriMusumePieceFace } from "@/games/hakoiri-musume/ui/board/HakoiriMusumePieceFace";
import { getHakoiriMusumeFigureBoxStyle } from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/figure-size";

type HowToPlayFigureProps = {
  layout: HakoiriMusumeLayout;
  pieces: readonly HakoiriMusumePiece[];
  /** 次に動かす駒。枠で囲む。 */
  operatedPieceIndex: number | null;
};

export function HowToPlayFigure({
  layout,
  pieces,
  operatedPieceIndex,
}: HowToPlayFigureProps) {
  return (
    <span
      inert
      className="block shrink-0"
      style={getHakoiriMusumeFigureBoxStyle(layout)}
    >
      <HakoiriMusumeBox layout={layout}>
        {pieces.map((piece, pieceIndex) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: 駒の番号は、動いても変わらない駒の識別になる
            key={pieceIndex}
            data-figure-piece={pieceIndex}
            data-operated={pieceIndex === operatedPieceIndex || undefined}
            className="absolute"
            style={toBoxStyle(
              getPieceRect(
                layout,
                getHakoiriMusumeCellPosition(layout, piece.cell),
                hakoiriMusumePieceShapes[piece.kind],
              ),
            )}
          >
            <HakoiriMusumePieceFace
              kind={piece.kind}
              target={piece.target}
              targetCount={layout.goals.length}
              cellCqw={100 / getBoxExtent(layout).width}
              grainSeed={pieceIndex}
            />
            {pieceIndex === operatedPieceIndex ? (
              // 木の駒の色はテーマで変わらないので、枠もテーマによらない濃い色にする。
              <span className="absolute inset-0 rounded-[2px] ring-2 ring-black/80 ring-inset" />
            ) : null}
          </span>
        ))}
      </HakoiriMusumeBox>
    </span>
  );
}
