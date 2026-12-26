import { playPartStyles } from "@/components/play-part-styles";
import type {
  ShikakuBoard,
  ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import {
  CELL_UNIT,
  getInnerSeamPath,
  getRectangleBoxStyle,
  getRectangleViewBox,
} from "@/games/shikaku/ui/board/board-geometry";
import {
  listWallSegments,
  type WallOpening,
} from "@/games/shikaku/ui/board/ShikakuBoard/room-layout";
import { ShikakuClues } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuClues";
import { ShikakuWalls } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuWalls";

type ShikakuDraftFrameProps = {
  board: ShikakuBoard;
  rectangle: ShikakuRectangle;
  openings: readonly WallOpening[];
};

/** これから引く壁を、薄く見せる。 */
export function ShikakuDraftFrame({
  board,
  rectangle,
  openings,
}: ShikakuDraftFrameProps) {
  const style = getRectangleBoxStyle(board, rectangle);
  const viewBox = getRectangleViewBox(rectangle);
  return (
    <>
      <span
        aria-hidden="true"
        data-draft=""
        className="pointer-events-none absolute"
        style={style}
      >
        <svg
          aria-hidden="true"
          className="absolute inset-0 block size-full"
          viewBox={viewBox}
          preserveAspectRatio="none"
        >
          <rect
            className="fill-(--floor-plan-draft-face)"
            x={rectangle.left * CELL_UNIT}
            y={rectangle.top * CELL_UNIT}
            width={rectangle.width * CELL_UNIT}
            height={rectangle.height * CELL_UNIT}
          />
          <path
            className={playPartStyles.rule}
            d={getInnerSeamPath(rectangle)}
          />
          <ShikakuClues board={board} area={rectangle} ground="paper" />
        </svg>
      </span>
      {/* 隣の部屋や赤い四角に隠れず、重なって消える四角の薄い壁にも紛れないよう、壁だけを全ての四角の上に重ねる。 */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute z-4"
        style={style}
      >
        <svg
          aria-hidden="true"
          className="absolute inset-0 block size-full overflow-visible stroke-(--floor-plan-draft-wall)"
          viewBox={viewBox}
          preserveAspectRatio="none"
        >
          <ShikakuWalls
            board={board}
            segments={listWallSegments(board, rectangle, openings)}
          />
        </svg>
      </span>
    </>
  );
}
