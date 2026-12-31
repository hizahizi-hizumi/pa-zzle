import { useRef } from "react";

import { TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE } from "@/components/TutorialSpotlight";
import { useTouchTap } from "@/components/touch-tap";
import {
  findRefutedTsumeShogiCheck,
  type TsumeShogiPlayedMove,
} from "@/games/tsume-shogi/play/use-tsume-shogi-play";
import {
  isSameTsumeShogiSquare,
  type TsumeShogiBoardPiece,
  type TsumeShogiSquare,
} from "@/games/tsume-shogi/puzzle/position";
import type {
  TsumeShogiPromotionChoice,
  TsumeShogiRejection,
  TsumeShogiSelection,
} from "@/games/tsume-shogi/session/session";
import { isCoveredByTsumeShogiPromotionPicker } from "@/games/tsume-shogi/ui/board/promotion-picker-placement";
import { TsumeShogiBoardLines } from "@/games/tsume-shogi/ui/board/TsumeShogiBoardLines";
import { pieceMotionSelector } from "@/games/tsume-shogi/ui/board/TsumeShogiPieceGlyph/piece-glyph-frame";
import { TsumeShogiPromotionPicker } from "@/games/tsume-shogi/ui/board/TsumeShogiPromotionPicker";
import {
  TsumeShogiSquareButton,
  type TsumeShogiSquareHighlight,
} from "@/games/tsume-shogi/ui/board/TsumeShogiSquareButton";
import { formatTsumeShogiRank } from "@/games/tsume-shogi/ui/piece-label";
import { tsumeShogiToneClassNames } from "@/games/tsume-shogi/ui/tsume-shogi-tone";
import { useRejectedPieceFeedback } from "@/games/tsume-shogi/ui/use-rejected-piece-feedback";
import { cn } from "@/lib/utils";

type TsumeShogiBoardProps = {
  boardPieces: readonly TsumeShogiBoardPiece[];
  selection: TsumeShogiSelection | null;
  shownMoves: readonly TsumeShogiPlayedMove[];
  shownMovesRestored: boolean;
  promotionChoice: TsumeShogiPromotionChoice | null;
  rejection: TsumeShogiRejection | null;
  mated: boolean;
  interactionDisabled: boolean;
  tutorialMark?: { square: TsumeShogiSquare; recallId: number | null } | null;
  spotlitSquares?: readonly TsumeShogiSquare[] | null;
  /** 一段目から何段を見せるか。盤の途中で切るときは、線をその下まで伸ばして薄く消す。 */
  shownRankCount?: number;
  onSelectSquare: (square: TsumeShogiSquare) => void;
  onChoosePromotion: (promote: boolean) => void;
};

const files = [9, 8, 7, 6, 5, 4, 3, 2, 1] as const;
const ranks = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

/** 段の途中で切った盤の下に、消えていく線を見せる高さ。升の高さに対する比。 */
export const TSUME_SHOGI_CROPPED_RANK_RATIO = 0.5;

export const TSUME_SHOGI_SELECTED_PIECE_GLYPH_SELECTOR = `[data-selected-piece] ${pieceMotionSelector}`;

export function findTsumeShogiBoardPiece(
  boardPieces: readonly TsumeShogiBoardPiece[],
  square: TsumeShogiSquare,
) {
  return (
    boardPieces.find((boardPiece) =>
      isSameTsumeShogiSquare(boardPiece.square, square),
    )?.piece ?? null
  );
}

type TsumeShogiSquareHighlightSource = {
  boardPieces: readonly TsumeShogiBoardPiece[];
  selection: TsumeShogiSelection | null;
  promotionChoice: TsumeShogiPromotionChoice | null;
  shownMoves: readonly TsumeShogiPlayedMove[];
  mated: boolean;
  rejectedPieceFlashing: boolean;
};

export function getTsumeShogiSquareHighlight(
  {
    boardPieces,
    selection,
    promotionChoice,
    shownMoves,
    mated,
    rejectedPieceFlashing,
  }: TsumeShogiSquareHighlightSource,
  square: TsumeShogiSquare,
): TsumeShogiSquareHighlight | null {
  const piece = findTsumeShogiBoardPiece(boardPieces, square);
  if (mated && piece?.type === "king") return "mated";
  if (
    selection?.type === "board" &&
    isSameTsumeShogiSquare(selection.square, square)
  ) {
    return rejectedPieceFlashing ? "rejected" : "selected";
  }
  if (promotionChoice && isSameTsumeShogiSquare(promotionChoice.to, square)) {
    return "promotion-target";
  }
  const wrongCheck = findRefutedTsumeShogiCheck(shownMoves);
  if (wrongCheck && isSameTsumeShogiSquare(wrongCheck.move.to, square)) {
    return "wrong-check";
  }
  const lastMove = shownMoves.at(-1);
  if (lastMove && isSameTsumeShogiSquare(lastMove.move.to, square)) {
    return "last-move";
  }
  return null;
}

export function TsumeShogiBoard({
  boardPieces,
  selection,
  shownMoves,
  shownMovesRestored,
  promotionChoice,
  rejection,
  mated,
  interactionDisabled,
  tutorialMark = null,
  spotlitSquares = null,
  shownRankCount = ranks.length,
  onSelectSquare,
  onChoosePromotion,
}: TsumeShogiBoardProps) {
  const { getTapHandlers } = useTouchTap();
  const squaresRef = useRef<HTMLDivElement>(null);
  const shownRanks = ranks.slice(0, shownRankCount);
  const cropped = shownRankCount < ranks.length;
  const rankRowsStyle = {
    gridTemplateRows: `repeat(${shownRankCount}, minmax(0, 1fr))`,
  };
  const lastMove = shownMoves.at(-1) ?? null;
  const promotingPiece = promotionChoice
    ? findTsumeShogiBoardPiece(boardPieces, promotionChoice.from)
    : null;

  const rejectedPieceFlashing = useRejectedPieceFeedback(
    rejection,
    squaresRef,
    TSUME_SHOGI_SELECTED_PIECE_GLYPH_SELECTOR,
  );
  const highlightSource = {
    boardPieces,
    selection,
    promotionChoice,
    shownMoves,
    mated,
    rejectedPieceFlashing,
  };

  return (
    <div className="grid size-full grid-cols-[var(--board-frame)_minmax(0,1fr)_var(--board-frame)] grid-rows-[var(--board-frame)_minmax(0,1fr)_var(--board-bottom)]">
      <div
        aria-hidden="true"
        data-clear="vanish"
        className={cn(
          "relative col-start-2 row-start-1 grid grid-cols-9 items-center text-center font-medium text-[max(0.5625rem,calc(var(--board-width)*0.0261))] leading-none group-data-cleared/clear:opacity-0",
          tsumeShogiToneClassNames.boardLettering,
        )}
      >
        {files.map((file) => (
          <span key={file}>{file}</span>
        ))}
      </div>
      <div
        ref={squaresRef}
        role="group"
        aria-label="盤"
        {...(spotlitSquares !== null && {
          [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "",
        })}
        className="relative isolate col-start-2 row-start-2 grid grid-cols-9"
        style={rankRowsStyle}
      >
        {shownRanks.map((rank) =>
          files.map((file) => {
            const square = { file, rank };
            const arrivedMove =
              lastMove &&
              !shownMovesRestored &&
              isSameTsumeShogiSquare(lastMove.move.to, square)
                ? lastMove
                : null;
            return (
              <TsumeShogiSquareButton
                key={`${file}-${rank}`}
                square={square}
                piece={findTsumeShogiBoardPiece(boardPieces, square)}
                arrivedMove={arrivedMove}
                highlight={getTsumeShogiSquareHighlight(
                  highlightSource,
                  square,
                )}
                mated={mated}
                tutorialMarkRecallId={
                  tutorialMark &&
                  isSameTsumeShogiSquare(tutorialMark.square, square)
                    ? tutorialMark.recallId
                    : undefined
                }
                spotlit={
                  spotlitSquares?.some((spotlit) =>
                    isSameTsumeShogiSquare(spotlit, square),
                  ) ?? false
                }
                disabled={interactionDisabled}
                tapHandlers={getTapHandlers(() => onSelectSquare(square))}
                pieceCovered={
                  promotionChoice !== null &&
                  isCoveredByTsumeShogiPromotionPicker(
                    square,
                    promotionChoice.to,
                  )
                }
              />
            );
          }),
        )}
        <div
          aria-hidden="true"
          className={cn(
            // 外枠の線がマスクで切れないよう、線の外まで広げた箱に掛ける。
            "pointer-events-none absolute -inset-x-1 -top-1 -bottom-(--board-bottom)",
            cropped &&
              "mask-[linear-gradient(to_top,transparent,#000_var(--board-bottom))]",
          )}
        >
          <div
            className={cn(
              "absolute inset-x-1 top-1",
              cropped ? "bottom-0" : "bottom-(--board-bottom)",
            )}
          >
            <TsumeShogiBoardLines
              files={files.length}
              ranks={shownRankCount}
              bottomExtension={cropped ? TSUME_SHOGI_CROPPED_RANK_RATIO : 0}
            />
          </div>
        </div>
        {promotionChoice && promotingPiece && (
          // 成・不成の選択肢は9段の盤の中の位置で置くので、見せる段の数にかかわらず、9段の盤の大きさの箱に置く。
          <div
            className="pointer-events-none absolute inset-x-0 top-0 z-20 [&>[role=group]]:pointer-events-auto"
            style={{ height: `${(100 * ranks.length) / shownRankCount}%` }}
          >
            <TsumeShogiPromotionPicker
              to={promotionChoice.to}
              pieceType={promotingPiece.type}
              spotlit={spotlitSquares !== null}
              optionTapHandlers={{
                promote: getTapHandlers(() => onChoosePromotion(true)),
                keep: getTapHandlers(() => onChoosePromotion(false)),
              }}
            />
          </div>
        )}
      </div>
      <div
        aria-hidden="true"
        data-clear="vanish"
        className={cn(
          "relative col-start-3 row-start-2 grid font-medium text-[max(0.53125rem,calc(var(--board-width)*0.0246))] leading-none group-data-cleared/clear:opacity-0",
          tsumeShogiToneClassNames.boardLettering,
        )}
        style={rankRowsStyle}
      >
        {shownRanks.map((rank) => (
          <span key={rank} className="flex items-center justify-center">
            {formatTsumeShogiRank(rank)}
          </span>
        ))}
      </div>
    </div>
  );
}
