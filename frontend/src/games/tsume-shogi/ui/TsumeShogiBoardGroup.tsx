import type { CSSProperties, ReactNode } from "react";

import {
  TSUME_SHOGI_SQUARE_HEIGHT,
  TSUME_SHOGI_SQUARE_WIDTH,
} from "@/games/tsume-shogi/ui/board/piece-shape";
import { TsumeShogiPieceBox } from "@/games/tsume-shogi/ui/TsumeShogiPieceBox";

/** 升の外の、筋と段の字を書く木の余りの幅。盤の幅に対する比。 */
const BOARD_FRAME_RATIO = 13 / 355;
const SQUARE_HEIGHT_RATIO =
  TSUME_SHOGI_SQUARE_HEIGHT / TSUME_SHOGI_SQUARE_WIDTH;
const BOARD_HEIGHT_RATIO =
  2 * BOARD_FRAME_RATIO + (1 - 2 * BOARD_FRAME_RATIO) * SQUARE_HEIGHT_RATIO;

export const tsumeShogiBoardFrameStyle = {
  "--piece-box-height": "1.3125rem",
  "--komadai-height": "4.125rem",
  "--komadai-gap": "0.875rem",
} as CSSProperties;

const tsumeShogiBoardGroupSizeStyle = {
  ...tsumeShogiBoardFrameStyle,
  "--board-available-height":
    "calc(100cqh - var(--piece-box-height) - var(--komadai-height) - var(--below-komadai-height))",
  "--board-height": `calc((var(--board-width) - 2 * var(--board-frame)) * ${SQUARE_HEIGHT_RATIO} + 2 * var(--board-frame))`,
} as CSSProperties;

const playSizeStyle = {
  ...tsumeShogiBoardGroupSizeStyle,
  // 棋譜の3行目が、駒台の高さから下へはみ出す分。
  "--below-komadai-height": "0.625rem",
  // 升を指で押し分けられる大きさにするため、盤を画面の幅いっぱい近くまで広げる。
  "--board-gutter": "clamp(4px, calc(4px + (100cqw - 320px) / 35), 6px)",
  "--board-width": `min(calc(100cqw - 2 * var(--board-gutter)), calc(var(--board-available-height) / ${BOARD_HEIGHT_RATIO}), 40rem)`,
  "--board-frame": `calc(var(--board-width) * ${BOARD_FRAME_RATIO})`,
  // 高さが余る画面では、盤を画面の中央より少し上に置く。
  "--board-group-lift":
    "min(1.3125rem, calc(var(--board-available-height) - var(--board-height)))",
} as CSSProperties;

const tutorialSizeStyle = {
  ...tsumeShogiBoardGroupSizeStyle,
  // 駒台の下に棋譜の行を置く。持駒の下に出る指が、盤のすぐ下の説明の文に重ならない高さも兼ねる。
  "--below-komadai-height": "2rem",
  // 盤が小さいので、筋と段の字が縁に収まる太さを保つ。
  "--board-frame": "0.75rem",
  "--board-width": `min(100cqw, calc((var(--board-available-height) - 2 * var(--board-frame)) / ${SQUARE_HEIGHT_RATIO} + 2 * var(--board-frame)), 40rem)`,
  "--board-group-lift": "0px",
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
      className="mb-(--board-group-lift) flex w-(--board-width) flex-col"
      style={context === "tutorial" ? tutorialSizeStyle : playSizeStyle}
    >
      <div className="h-(--piece-box-height)">
        <TsumeShogiPieceBox />
      </div>
      <div className="relative h-(--board-height)">{board}</div>
      <div className="h-(--komadai-height)">{hand}</div>
      <div className="h-(--below-komadai-height) pt-1">
        {statusBelowKomadai}
      </div>
    </div>
  );
}
