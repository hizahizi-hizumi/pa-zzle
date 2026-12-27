import { playPartStyles } from "@/components/play-part-styles";
import type {
  ShikakuBoard,
  ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import { draftFaceColor } from "@/games/shikaku/ui/board/board-colors";
import {
  getInnerSeamPath,
  getRectangleBoxStyle,
  getRectangleFaceBox,
  getRectangleViewBox,
} from "@/games/shikaku/ui/board/board-geometry";
import { rectangleOutlineClassName } from "@/games/shikaku/ui/board/ShikakuBoard/rectangle-outline";
import { ShikakuClues } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuClues";
import { cn } from "@/lib/utils";

type ShikakuDraftFrameProps = {
  board: ShikakuBoard;
  rectangle: ShikakuRectangle;
};

/** これから引く四角を、明るい面と濃い輪郭で見せる。 */
export function ShikakuDraftFrame({
  board,
  rectangle,
}: ShikakuDraftFrameProps) {
  return (
    <span
      aria-hidden="true"
      data-draft=""
      className="pointer-events-none absolute"
      style={getRectangleBoxStyle(board, rectangle)}
    >
      <svg
        aria-hidden="true"
        className="absolute inset-0 block size-full"
        viewBox={getRectangleViewBox(rectangle)}
        preserveAspectRatio="none"
      >
        <rect
          className={cn(rectangleOutlineClassName, "stroke-play-own")}
          style={{ fill: draftFaceColor }}
          {...getRectangleFaceBox(rectangle)}
        />
        <path className={playPartStyles.rule} d={getInnerSeamPath(rectangle)} />
        <ShikakuClues board={board} area={rectangle} ground="open" />
      </svg>
    </span>
  );
}
