import { playPartStyles } from "@/components/play-part-styles";
import type { ShikakuBoard } from "@/games/shikaku/puzzle/board";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/transitions";
import {
  FACE_INSET,
  getInnerSeamPath,
  getRectangleFaceBox,
  getRectangleViewBox,
} from "@/games/shikaku/ui/board/board-geometry";
import { ShikakuClues } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuClues";

type ShikakuRectangleFaceProps = {
  board: ShikakuBoard;
  rectangle: ShikakuDrawnRectangle;
  /** 薄く透かす姿で描く。 */
  faded: boolean;
};

export function ShikakuRectangleFace({
  board,
  rectangle,
  faded,
}: ShikakuRectangleFaceProps) {
  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 block size-full"
      viewBox={getRectangleViewBox(rectangle)}
      preserveAspectRatio="none"
    >
      {rectangle.isFitting ? (
        <>
          <rect className="fill-play-own" {...getRectangleFaceBox(rectangle)} />
          {/* 透かした四角の下には、盤の数字が見える。重ねると、どちらの数字も読めなくなる。 */}
          {!faded && (
            <ShikakuClues board={board} area={rectangle} ground="rectangle" />
          )}
        </>
      ) : (
        <>
          <path
            d={getInnerSeamPath(rectangle, FACE_INSET)}
            className={playPartStyles.rule}
          />
          <rect
            className={playPartStyles.wrongOutline}
            {...getRectangleFaceBox(rectangle)}
          />
        </>
      )}
    </svg>
  );
}
