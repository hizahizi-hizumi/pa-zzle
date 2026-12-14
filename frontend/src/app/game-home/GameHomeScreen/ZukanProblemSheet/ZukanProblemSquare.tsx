import { memo } from "react";

import {
  getZukanStamp,
  type ZukanChangeStage,
} from "@/app/game-home/GameHomeScreen/zukan-change-reveal";
import {
  describeZukanProblem,
  getZukanProblemStatusColorClassName,
} from "@/app/game-home/GameHomeScreen/zukan-problem-appearance";
import {
  getZukanSheetPieceFaceId,
  ZUKAN_SHEET_PIECE_GROOVE_ID,
} from "@/features/zukan/ui/zukan-piece-material";
import {
  getZukanPiecePath,
  ZUKAN_PIECE_GROOVE_WIDTH,
  ZUKAN_PIECE_VIEW_BOX,
  type ZukanPieceShape,
} from "@/features/zukan/ui/zukan-piece-shape";
import {
  getZukanProblemStatus,
  type ZukanProblem,
  type ZukanProblemStatus,
} from "@/features/zukan/zukan-collection";
import type { ZukanProblemChange } from "@/features/zukan/zukan-last-viewed";
import type { GameResultLevel } from "@/games/result";

type ZukanProblemSquareProps = {
  problem: ZukanProblem;
  index: number;
  pieceShape: ZukanPieceShape;
  numberDigitCount: number;
  isTabStop: boolean;
  isSelected: boolean;
  isFilteredOut: boolean;
  change: ZukanProblemChange | null;
  changeStage: ZukanChangeStage | null;
};

const SELECTION_HALO_WIDTH = 0.2;
const SELECTION_LINE_WIDTH = 0.083;
const HOVER_LINE_WIDTH = 0.11;

function isSolvedStatus(status: ZukanProblemStatus): status is GameResultLevel {
  return status !== "untouched" && status !== "attempted";
}

const PIECE_LAYER_CLASS_NAME =
  "pointer-events-none absolute -top-1/2 -left-1/2 size-[200%] overflow-visible";

function ZukanProblemSquareContent({
  problem,
  index,
  pieceShape,
  numberDigitCount,
  isTabStop,
  isSelected,
  isFilteredOut,
  change,
  changeStage,
}: ZukanProblemSquareProps) {
  const status = getZukanProblemStatus(problem);
  const isPending = changeStage === "waiting" || changeStage === "stamping";
  const hasStamp = isPending || changeStage === "landed";
  const isLifted = changeStage === "stamping" || changeStage === "landed";
  const shownStatus =
    change !== null && isPending ? change.previousStatus : status;
  const path = getZukanPiecePath(pieceShape);

  // 選んだピースの囲みと、ホバー・フォーカス・入るピースの線は隣のピースへはみ出すので、そのピースを手前に重ねる。選んだピースと入るピースは、隣のホバーより手前に置く。
  // 重ね順は台紙の中に閉じ（台紙が `isolate`）、台紙の外の詳細やレベルのカードより手前には出ない。
  const layerClassName = isSelected
    ? "z-20"
    : "hover:z-10 focus-visible:z-10 data-zukan-play-entry-piece:z-20";
  // 押す姿はマスより大きく浮くので、選んだマスも含めて周りのマスより手前に重ねる。
  const stampClassName = isLifted ? "z-30" : "";
  const filteredOutClassName = isFilteredOut && !isSelected ? "opacity-30" : "";
  const description = describeZukanProblem(problem, numberDigitCount, change);
  const stamp = change === null ? null : getZukanStamp(problem, change);

  return (
    <button
      // 押す・矢印キーの操作は台紙がまとめて受けるので、マス自身はイベントを持たない。
      type="button"
      data-index={index}
      // `readZukanStamp` と `playZukanStamp` が押す演出に必要な情報を DOM から読むため。
      data-piece-shape={pieceShape}
      data-change-stage={changeStage ?? undefined}
      data-change-level={stamp?.level}
      data-change-raised={stamp?.isRaised ? "" : undefined}
      data-filtered-out={isFilteredOut ? "" : undefined}
      tabIndex={isTabStop ? 0 : -1}
      aria-label={
        isFilteredOut ? `${description} 絞り込みの条件外` : description
      }
      aria-current={isSelected ? "true" : undefined}
      className={`group relative aspect-square w-full scroll-m-3 outline-none ${layerClassName} ${stampClassName} ${filteredOutClassName}`}
    >
      {}
      <svg
        aria-hidden="true"
        viewBox={ZUKAN_PIECE_VIEW_BOX}
        className={`${PIECE_LAYER_CLASS_NAME} ${getZukanProblemStatusColorClassName(shownStatus)}`}
      >
        {isSelected && (
          <path
            d={path}
            className="fill-background stroke-background"
            strokeWidth={SELECTION_HALO_WIDTH}
            strokeLinejoin="round"
          />
        )}
        {isSolvedStatus(shownStatus) ? (
          <path
            d={path}
            fill={`url(#${getZukanSheetPieceFaceId(shownStatus)})`}
            stroke={`url(#${ZUKAN_SHEET_PIECE_GROOVE_ID})`}
            strokeWidth={ZUKAN_PIECE_GROOVE_WIDTH}
            strokeLinejoin="round"
          />
        ) : (
          <path
            d={path}
            fill="currentColor"
            className="stroke-background"
            strokeWidth={ZUKAN_PIECE_GROOVE_WIDTH}
            strokeLinejoin="round"
          />
        )}
        <path
          d={path}
          fill="none"
          className={
            isSelected
              ? "stroke-foreground"
              : "stroke-ring opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 group-data-zukan-play-entry-piece:stroke-foreground group-data-zukan-play-entry-piece:opacity-100"
          }
          strokeWidth={isSelected ? SELECTION_LINE_WIDTH : HOVER_LINE_WIDTH}
          strokeLinejoin="round"
        />
      </svg>
      {}
      {hasStamp && (
        <svg
          aria-hidden="true"
          data-stamp-part="shadow"
          viewBox={ZUKAN_PIECE_VIEW_BOX}
          className={`${PIECE_LAYER_CLASS_NAME} translate-y-[3px] text-black/35 opacity-0 blur-[2px]`}
        >
          <path d={path} fill="currentColor" />
        </svg>
      )}
      {hasStamp && stamp !== null && (
        <span
          aria-hidden="true"
          data-stamp-part="face"
          className={`${PIECE_LAYER_CLASS_NAME} opacity-0`}
        >
          <svg viewBox={ZUKAN_PIECE_VIEW_BOX} className="size-full">
            <path
              d={path}
              fill={`url(#${getZukanSheetPieceFaceId(stamp.level)})`}
            />
            {}
            {change?.kind === "raised" && (
              <path
                data-stamp-part="previous"
                d={path}
                fill={`url(#${getZukanSheetPieceFaceId(change.previousStatus)})`}
              />
            )}
            <path
              d={path}
              fill="none"
              stroke={`url(#${ZUKAN_SHEET_PIECE_GROOVE_ID})`}
              strokeWidth={ZUKAN_PIECE_GROOVE_WIDTH}
              strokeLinejoin="round"
            />
          </svg>
        </span>
      )}
      {}
      {changeStage === "marked" && (
        <span
          aria-hidden="true"
          data-change-mark=""
          className="absolute inset-0 m-auto size-1.5 rounded-full bg-background"
        />
      )}
    </button>
  );
}

export const ZukanProblemSquare = memo(ZukanProblemSquareContent);
