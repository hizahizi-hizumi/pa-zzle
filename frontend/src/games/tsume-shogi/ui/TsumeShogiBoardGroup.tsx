import type { CSSProperties, ReactNode } from "react";

import {
  TSUME_SHOGI_SQUARE_HEIGHT,
  TSUME_SHOGI_SQUARE_WIDTH,
} from "@/games/tsume-shogi/ui/board/piece-shape";
import { TSUME_SHOGI_CROPPED_RANK_RATIO } from "@/games/tsume-shogi/ui/board/TsumeShogiBoard";
import { TsumeShogiPieceBox } from "@/games/tsume-shogi/ui/TsumeShogiPieceBox";
import { cn } from "@/lib/utils";

/** 升の外の、筋と段の字を書く木の余りの幅。盤の幅に対する比。 */
const BOARD_FRAME_RATIO = 13 / 355;
const SQUARE_HEIGHT_RATIO =
  TSUME_SHOGI_SQUARE_HEIGHT / TSUME_SHOGI_SQUARE_WIDTH;
const BOARD_HEIGHT_RATIO =
  2 * BOARD_FRAME_RATIO + (1 - 2 * BOARD_FRAME_RATIO) * SQUARE_HEIGHT_RATIO;

/** チュートリアルの駒は玉の初めの段から数段のうちに収まるので、残りの段を切って升を本番に近い大きさにする。 */
export const TSUME_SHOGI_TUTORIAL_RANK_COUNT = 5;
const TUTORIAL_RANKS_PER_SQUARE_WIDTH =
  (TSUME_SHOGI_TUTORIAL_RANK_COUNT + TSUME_SHOGI_CROPPED_RANK_RATIO) *
  SQUARE_HEIGHT_RATIO;

export const tsumeShogiBoardFrameStyle = {
  "--piece-box-height": "1.3125rem",
  "--komadai-height":
    "calc(var(--komadai-gap) + var(--hand-piece-height, 2.4375rem) + 0.8125rem)",
  "--komadai-gap": "0.875rem",
} as CSSProperties;

const tsumeShogiBoardGroupSizeStyle = {
  ...tsumeShogiBoardFrameStyle,
  "--board-available-height":
    "calc(100cqh - var(--piece-box-height) - var(--komadai-height) - var(--below-komadai-height))",
} as CSSProperties;

const playSizeStyle = {
  ...tsumeShogiBoardGroupSizeStyle,
  // 棋譜の3行目が、駒台の高さから下へはみ出す分。
  "--below-komadai-height": "0.625rem",
  // 升を指で押し分けられる大きさにするため、盤を画面の幅いっぱい近くまで広げる。
  "--board-gutter": "clamp(4px, calc(4px + (100cqw - 320px) / 35), 6px)",
  "--board-width": `min(calc(100cqw - 2 * var(--board-gutter)), calc(var(--board-available-height) / ${BOARD_HEIGHT_RATIO}), 40rem)`,
  "--board-frame": `calc(var(--board-width) * ${BOARD_FRAME_RATIO})`,
  "--board-bottom": "var(--board-frame)",
  "--board-height": `calc((var(--board-width) - 2 * var(--board-frame)) * ${SQUARE_HEIGHT_RATIO} + 2 * var(--board-frame))`,
} as CSSProperties;

const tutorialSizeStyle = {
  ...tsumeShogiBoardGroupSizeStyle,
  // 駒台の下に棋譜の行を置く。持駒の下に出る指が、盤のすぐ下の説明の文に重ならない高さも兼ねる。
  "--below-komadai-height": "2rem",
  // 盤が大きい画面では筋と段の字も大きくなるので、縁に収まる太さまで広げる。
  "--board-frame": "clamp(0.875rem, 2.2cqw, 1.5rem)",
  "--board-width": `min(100cqw, calc((var(--board-available-height) - var(--board-frame)) / ${TUTORIAL_RANKS_PER_SQUARE_WIDTH} * 9 + 2 * var(--board-frame)), 40rem)`,
  "--board-bottom": `calc((var(--board-width) - 2 * var(--board-frame)) / 9 * ${SQUARE_HEIGHT_RATIO * TSUME_SHOGI_CROPPED_RANK_RATIO})`,
  "--board-height": `calc((var(--board-width) - 2 * var(--board-frame)) / 9 * ${TUTORIAL_RANKS_PER_SQUARE_WIDTH} + var(--board-frame))`,
} as CSSProperties;

type TsumeShogiBoardGroupProps = {
  board: ReactNode;
  hand: ReactNode;
  statusBelowKomadai?: ReactNode;
  context?: "play" | "tutorial";
};

export function TsumeShogiBoardGroup({
  board,
  hand,
  statusBelowKomadai,
  context = "play",
}: TsumeShogiBoardGroupProps) {
  return (
    <div
      className={cn(
        "flex w-(--board-width) flex-col sm:[--hand-piece-height:3.25rem]",
        context === "play" && "max-sm:h-full",
      )}
      style={context === "tutorial" ? tutorialSizeStyle : playSizeStyle}
    >
      <div className={cn(context === "play" && "max-sm:my-auto")}>
        <div
          data-clear="vanish"
          className="h-(--piece-box-height) px-(--board-frame) group-data-cleared/clear:opacity-0"
        >
          <TsumeShogiPieceBox />
        </div>
        <div className="relative h-(--board-height)">{board}</div>
      </div>
      <div
        data-clear="vanish"
        className="h-(--komadai-height) px-(--board-frame) group-data-cleared/clear:opacity-0"
      >
        {hand}
      </div>
      <div
        data-clear="vanish"
        className="h-(--below-komadai-height) px-(--board-frame) pt-1 group-data-cleared/clear:opacity-0"
      >
        {statusBelowKomadai}
      </div>
    </div>
  );
}
