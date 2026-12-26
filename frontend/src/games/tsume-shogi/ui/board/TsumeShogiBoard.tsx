import { useRef } from "react";

import {
  getTutorialSpotlightAreaColorStyle,
  TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE,
} from "@/components/TutorialSpotlight";
import { useTouchTap } from "@/components/touch-tap";
import type { TsumeShogiPlayedMove } from "@/games/tsume-shogi/play/use-tsume-shogi-play";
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
import { TsumeShogiBoardWood } from "@/games/tsume-shogi/ui/board/TsumeShogiBoardWood";
import { pieceMotionSelector } from "@/games/tsume-shogi/ui/board/TsumeShogiPieceGlyph/piece-glyph-frame";
import { TsumeShogiPromotionPicker } from "@/games/tsume-shogi/ui/board/TsumeShogiPromotionPicker";
import {
  TsumeShogiSquareButton,
  type TsumeShogiSquareHighlight,
} from "@/games/tsume-shogi/ui/board/TsumeShogiSquareButton";
import { formatTsumeShogiRank } from "@/games/tsume-shogi/ui/piece-label";
import {
  tsumeShogiBoardSurfaceColor,
  tsumeShogiToneClassNames,
} from "@/games/tsume-shogi/ui/tsume-shogi-tone";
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
  onSelectSquare: (square: TsumeShogiSquare) => void;
  onChoosePromotion: (promote: boolean) => void;
};

const files = [9, 8, 7, 6, 5, 4, 3, 2, 1] as const;
const ranks = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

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
  lastMove: TsumeShogiPlayedMove | null;
  mated: boolean;
  rejectedPieceFlashing: boolean;
};

export function getTsumeShogiSquareHighlight(
  {
    boardPieces,
    selection,
    promotionChoice,
    lastMove,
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
  if (lastMove && isSameTsumeShogiSquare(lastMove.move.to, square)) {
    return lastMove.side === "defender" && lastMove.line === "wrong"
      ? "refutation"
      : "last-move";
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
  onSelectSquare,
  onChoosePromotion,
}: TsumeShogiBoardProps) {
  const { getTapHandlers } = useTouchTap();
  const squaresRef = useRef<HTMLDivElement>(null);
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
    lastMove,
    mated,
    rejectedPieceFlashing,
  };

  return (
    <div className="grid size-full grid-cols-[var(--board-frame)_minmax(0,1fr)_var(--board-frame)] grid-rows-[var(--board-frame)_minmax(0,1fr)_var(--board-frame)]">
      <TsumeShogiBoardWood />
      <div
        aria-hidden="true"
        className={cn(
          "relative col-start-2 row-start-1 grid grid-cols-9 items-center text-center font-semibold text-[max(0.5625rem,calc(var(--board-width)*0.0261))] leading-none",
          tsumeShogiToneClassNames.boardLettering,
        )}
      >
        {files.map((file) => (
          <span key={file}>{file}</span>
        ))}
      </div>
      <div
        ref={squaresRef}
        data-board-squares=""
        role="group"
        aria-label="盤"
        {...(spotlitSquares !== null && {
          [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "",
          // 盤の面はこの要素の外に敷いていて、地からは読めないので、木の色で薄めるよう渡す。
          style: getTutorialSpotlightAreaColorStyle(
            tsumeShogiBoardSurfaceColor,
          ),
        })}
        className="relative isolate col-start-2 row-start-2 grid grid-cols-9 grid-rows-9"
      >
        {ranks.map((rank) =>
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
                clearGlow={mated}
                arrivedMove={arrivedMove}
                highlight={getTsumeShogiSquareHighlight(
                  highlightSource,
                  square,
                )}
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
        <TsumeShogiBoardLines files={files.length} ranks={ranks.length} />
        {promotionChoice && promotingPiece && (
          <TsumeShogiPromotionPicker
            to={promotionChoice.to}
            pieceType={promotingPiece.type}
            spotlit={spotlitSquares !== null}
            optionTapHandlers={{
              promote: getTapHandlers(() => onChoosePromotion(true)),
              keep: getTapHandlers(() => onChoosePromotion(false)),
            }}
          />
        )}
      </div>
      <div
        aria-hidden="true"
        className={cn(
          "relative col-start-3 row-start-2 grid grid-rows-9 font-semibold text-[max(0.53125rem,calc(var(--board-width)*0.0246))] leading-none",
          tsumeShogiToneClassNames.boardLettering,
        )}
      >
        {ranks.map((rank) => (
          <span key={rank} className="flex items-center justify-center">
            {formatTsumeShogiRank(rank)}
          </span>
        ))}
      </div>
    </div>
  );
}
