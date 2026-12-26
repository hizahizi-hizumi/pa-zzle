import type { Ref } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import type { ShikakuBoard } from "@/games/shikaku/puzzle/board";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/transitions";
import {
  FACE_INSET,
  getInnerSeamPath,
  getRectangleFaceBox,
  getRectangleViewBox,
} from "@/games/shikaku/ui/board/board-geometry";
import { rectangleOutlineClassName } from "@/games/shikaku/ui/board/ShikakuBoard/rectangle-outline";
import { ShikakuClues } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuClues";
import { cn } from "@/lib/utils";

type ShikakuRectangleFaceProps = {
  board: ShikakuBoard;
  rectangle: ShikakuDrawnRectangle;
  /** 薄く透かす姿で描く。 */
  faded?: boolean;
  /** 完成したときに白く照らす段。完成していなければ `null`。 */
  clearStep?: number | null;
  ref?: Ref<SVGSVGElement>;
};

export function ShikakuRectangleFace({
  board,
  rectangle,
  faded = false,
  clearStep = null,
  ref,
}: ShikakuRectangleFaceProps) {
  const lit = clearStep !== null;
  return (
    <svg
      ref={ref}
      aria-hidden="true"
      className="absolute inset-0 block size-full"
      viewBox={getRectangleViewBox(rectangle)}
      preserveAspectRatio="none"
    >
      {rectangle.isFitting ? (
        <>
          <rect
            data-clear-part="face"
            data-clear-step={clearStep ?? undefined}
            className={lit ? "fill-play-touch" : "fill-play-own"}
            {...getRectangleFaceBox(rectangle)}
          />
          {/* 透かした四角の下には、盤の数字が見える。重ねると、どちらの数字も読めなくなる。 */}
          {!faded && (
            <ShikakuClues
              board={board}
              area={rectangle}
              ground={lit ? "lit" : "rectangle"}
              clearStep={clearStep}
            />
          )}
        </>
      ) : (
        <>
          <path
            d={getInnerSeamPath(rectangle, FACE_INSET)}
            className={playPartStyles.rule}
          />
          <rect
            className={cn(
              rectangleOutlineClassName,
              "fill-none stroke-play-wrong",
            )}
            {...getRectangleFaceBox(rectangle)}
          />
        </>
      )}
    </svg>
  );
}
