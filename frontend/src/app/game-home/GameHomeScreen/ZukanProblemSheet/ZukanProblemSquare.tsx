import { memo } from "react";

import { ZukanSquarePiece } from "@/app/game-home/GameHomeScreen/ZukanProblemSheet/ZukanProblemSquare/ZukanSquarePiece";
import {
  getZukanStamp,
  type ZukanChangeStage,
} from "@/app/game-home/GameHomeScreen/zukan-change-reveal";
import { describeZukanProblem } from "@/app/game-home/GameHomeScreen/zukan-problem-appearance";
import { getZukanStampTier } from "@/app/game-home/GameHomeScreen/zukan-stamp-effects";
import {
  getZukanPiecePath,
  ZUKAN_PIECE_VIEW_BOX,
  type ZukanPieceShape,
} from "@/features/zukan/ui/zukan-piece-shape";
import { getZukanProblemStatusColorClassName } from "@/features/zukan/ui/zukan-problem-status-appearance";
import {
  getZukanProblemStatus,
  isSolvedZukanStatus,
  type ZukanProblem,
} from "@/features/zukan/zukan-collection";
import type { ZukanProblemChange } from "@/features/zukan/zukan-last-viewed";

type ZukanProblemSquareProps = {
  problem: ZukanProblem;
  index: number;
  pieceShape: ZukanPieceShape;
  numberDigitCount: number;
  isTabStop: boolean;
  isSelected: boolean;
  isPointed: boolean;
  isEnteringPlay: boolean;
  isFilteredOut: boolean;
  change: ZukanProblemChange | null;
  changeStage: ZukanChangeStage | null;
};

const SELECTION_HALO_WIDTH = 0.2;
const SELECTION_LINE_WIDTH = 0.083;
const HOVER_LINE_WIDTH = 0.11;

const PIECE_LAYER_CLASS_NAME =
  "pointer-events-none absolute -top-1/2 -left-1/2 size-[200%] overflow-visible";

function ZukanProblemSquareContent({
  problem,
  index,
  pieceShape,
  numberDigitCount,
  isTabStop,
  isSelected,
  isPointed,
  isEnteringPlay,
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
  const layerClassName =
    isSelected || isEnteringPlay ? "z-20" : isPointed ? "z-10" : "";
  // 押す姿はマスより大きく浮くので、選んだマスも含めて周りのマスより手前に重ねる。
  const stampClassName = isLifted ? "z-30" : "";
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
      // 結果から運ばれてきたピースが、押す演出の始まりと同じ高さで待てるようにするため。
      data-change-lift={
        stamp === null ? undefined : getZukanStampTier(stamp.level).liftedScale
      }
      data-change-raised={stamp?.isRaised ? "" : undefined}
      data-filtered-out={isFilteredOut ? "" : undefined}
      tabIndex={isTabStop ? 0 : -1}
      aria-label={
        isFilteredOut ? `${description} 絞り込みの条件外` : description
      }
      aria-current={isSelected ? "true" : undefined}
      className={`relative aspect-square w-full scroll-m-3 outline-none ${layerClassName} ${stampClassName}`}
    >
      {/* マスの絵は台紙の絵が持つので、囲みを付けるマスだけに重ねる。 */}
      {(isSelected || isEnteringPlay || isPointed) && (
        <svg
          aria-hidden="true"
          viewBox={ZUKAN_PIECE_VIEW_BOX}
          className={PIECE_LAYER_CLASS_NAME}
        >
          {isSelected && (
            <>
              <path
                d={path}
                className={`fill-current stroke-background ${getZukanProblemStatusColorClassName(shownStatus)}`}
                strokeWidth={SELECTION_HALO_WIDTH}
                strokeLinejoin="round"
              />
              {isSolvedZukanStatus(shownStatus) && (
                <ZukanSquarePiece path={path} level={shownStatus} />
              )}
            </>
          )}
          <path
            d={path}
            fill="none"
            className={
              isSelected || isEnteringPlay ? "stroke-foreground" : "stroke-ring"
            }
            strokeWidth={isSelected ? SELECTION_LINE_WIDTH : HOVER_LINE_WIDTH}
            strokeLinejoin="round"
          />
        </svg>
      )}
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
          // 衝撃波と粒の色は、この要素の文字色から読む。
          className={`${PIECE_LAYER_CLASS_NAME} opacity-0 ${getZukanProblemStatusColorClassName(stamp.level)}`}
        >
          <svg viewBox={ZUKAN_PIECE_VIEW_BOX} className="size-full">
            <ZukanSquarePiece
              path={path}
              level={stamp.level}
              previousStatus={
                change?.kind === "raised" ? change.previousStatus : undefined
              }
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
