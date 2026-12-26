import type { LoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import {
  getBoardFrame,
  getBoardPixelLength,
  getCellCenter,
} from "@/games/loop-puzzle/ui/board/board-geometry";
import { placeGrassTufts } from "@/games/loop-puzzle/ui/board/grass-tufts";

type PastureFieldProps = {
  board: LoopPuzzleBoard;
};

const BOARD_CORNER_RADIUS_PX = 3;

/** 盤の草地。数字のあるマスには草の束を描かない。 */
export function PastureField({ board }: PastureFieldProps) {
  return (
    <>
      <rect
        {...getBoardFrame(board)}
        rx={BOARD_CORNER_RADIUS_PX * getBoardPixelLength(board)}
        className="fill-(--pasture-field)"
      />
      {board.clues.flatMap(function renderTufts(clue, cell) {
        if (clue !== null) {
          return [];
        }
        const center = getCellCenter(board, cell);
        return placeGrassTufts(cell).map(({ path, x, y, size }, order) => (
          <path
            // biome-ignore lint/suspicious/noArrayIndexKey: マスの番号と束の順番が識別になる。
            key={`${cell}-${order}`}
            d={path}
            transform={`translate(${center.x + x} ${center.y + y}) scale(${size})`}
            className="fill-(--pasture-field-tuft)"
          />
        ));
      })}
    </>
  );
}
