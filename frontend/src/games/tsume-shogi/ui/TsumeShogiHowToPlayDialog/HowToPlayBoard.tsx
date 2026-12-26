import { type CSSProperties, useRef } from "react";

import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { HowToPlayVerdictMark } from "@/components/HowToPlayVerdictMark";
import { useTouchTap } from "@/components/touch-tap";
import {
  formatTsumeShogiSquareKey,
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
import {
  findTsumeShogiBoardPiece,
  getTsumeShogiSquareHighlight,
  TSUME_SHOGI_SELECTED_PIECE_GLYPH_SELECTOR,
} from "@/games/tsume-shogi/ui/board/TsumeShogiBoard";
import { TsumeShogiBoardLines } from "@/games/tsume-shogi/ui/board/TsumeShogiBoardLines";
import { TsumeShogiBoardWood } from "@/games/tsume-shogi/ui/board/TsumeShogiBoardWood";
import { TsumeShogiPromotionPicker } from "@/games/tsume-shogi/ui/board/TsumeShogiPromotionPicker";
import { TsumeShogiSquareButton } from "@/games/tsume-shogi/ui/board/TsumeShogiSquareButton";
import { formatTsumeShogiRank } from "@/games/tsume-shogi/ui/piece-label";
import type {
  TsumeShogiCandidateMark,
  TsumeShogiExampleHint,
} from "@/games/tsume-shogi/ui/TsumeShogiHowToPlayDialog/example-board";
import type { TsumeShogiFigureCrop } from "@/games/tsume-shogi/ui/TsumeShogiHowToPlayDialog/figure-boards";
import { tsumeShogiToneClassNames } from "@/games/tsume-shogi/ui/tsume-shogi-tone";
import { useRejectedPieceFeedback } from "@/games/tsume-shogi/ui/use-rejected-piece-feedback";
import { cn } from "@/lib/utils";

type HowToPlayBoardProps = {
  crop: TsumeShogiFigureCrop;
  coordinates: boolean;
  boardPieces: readonly TsumeShogiBoardPiece[];
  selection: TsumeShogiSelection | null;
  shownMoves: readonly TsumeShogiPlayedMove[];
  shownMovesRestored: boolean;
  promotionChoice: TsumeShogiPromotionChoice | null;
  rejection: TsumeShogiRejection | null;
  mated: boolean;
  interactionDisabled?: boolean;
  onSelectSquare?: (square: TsumeShogiSquare) => void;
  onChoosePromotion?: (promote: boolean) => void;
  hint?: TsumeShogiExampleHint | null;
  candidateMarks?: readonly TsumeShogiCandidateMark[];
  operatedSquare?: TsumeShogiSquare | null;
};

/** 本番の盤面と升の縦横比をそろえる。 */
const squareHeight = "calc(var(--tsume-shogi-figure-square) * 386 / 352)";
export const TSUME_SHOGI_FIGURE_LABELED_FRAME_MAX_PX = 21;

const frameWidths = {
  labeled: `clamp(16px, calc(var(--tsume-shogi-figure-square) * 0.34), ${TSUME_SHOGI_FIGURE_LABELED_FRAME_MAX_PX}px)`,
  plain: "clamp(3px, calc(var(--tsume-shogi-figure-square) * 0.16), 6px)",
} as const;

/** 小さな図はコマを横に並べる幅を確保するため、消える端を細くする。 */
const fadeRatios = { labeled: 0.5, plain: 0.25 } as const;

function createFadeMaskStyle(fadeWidth: string, fadeHeight: string) {
  return {
    maskImage: `linear-gradient(to right, transparent, #000 ${fadeWidth}), linear-gradient(to top, transparent, #000 ${fadeHeight})`,
    maskComposite: "intersect",
    WebkitMaskComposite: "source-in",
  } as CSSProperties;
}

function ignoreSquare() {}

function ignorePromotion() {}

export function HowToPlayBoard({
  crop,
  coordinates,
  boardPieces,
  selection,
  shownMoves,
  shownMovesRestored,
  promotionChoice,
  rejection,
  mated,
  interactionDisabled = false,
  onSelectSquare,
  onChoosePromotion,
  hint = null,
  candidateMarks = [],
  operatedSquare = null,
}: HowToPlayBoardProps) {
  const { getTapHandlers } = useTouchTap();
  const squaresRef = useRef<HTMLDivElement>(null);
  const files = Array.from(
    { length: crop.files },
    (_, index) => crop.files - index,
  );
  const ranks = Array.from({ length: crop.ranks }, (_, index) => index + 1);
  const lastMove = shownMoves.at(-1) ?? null;
  const interactive = onSelectSquare !== undefined;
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
  const promotingPiece = promotionChoice
    ? findTsumeShogiBoardPiece(boardPieces, promotionChoice.from)
    : null;
  const frameKind = coordinates ? "labeled" : "plain";
  const frameWidth = frameWidths[frameKind];
  const fadeWidth = `calc(var(--tsume-shogi-figure-square) * ${fadeRatios[frameKind]})`;
  const fadeHeight = `calc(${squareHeight} * ${fadeRatios[frameKind]})`;
  const fadeMaskStyle = createFadeMaskStyle(fadeWidth, fadeHeight);
  const gridStyle = {
    // 押す所の手がかりの枠と指の大きさを、升の幅に比べて決めさせる。
    "--how-to-play-unit": "var(--tsume-shogi-figure-square)",
    gridTemplateColumns: `${fadeWidth} calc(var(--tsume-shogi-figure-square) * ${crop.files}) ${frameWidth}`,
    gridTemplateRows: `${frameWidth} calc(${squareHeight} * ${crop.ranks}) ${fadeHeight}`,
  } as CSSProperties;

  function placeOnSquare(square: TsumeShogiSquare): CSSProperties {
    return {
      left: `${((crop.files - square.file) * 100) / crop.files}%`,
      top: `${((square.rank - 1) * 100) / crop.ranks}%`,
      width: `${100 / crop.files}%`,
      height: `${100 / crop.ranks}%`,
    };
  }

  const hintedSquare = hint?.type === "square" ? hint.square : null;
  const hintedPromotion = hint?.type === "promotion" ? hint.promote : null;

  return (
    // 成るかの選択肢や持ち上げた駒の重なり順を盤面の中に閉じ、遊び方の層が上に留めるタブの列の上に描かないようにする。
    <div className="relative isolate grid w-fit" style={gridStyle}>
      {}
      <div
        aria-hidden="true"
        className="pointer-events-none col-start-1 col-end-4 row-start-1 row-end-4 grid grid-cols-subgrid grid-rows-subgrid"
        style={fadeMaskStyle}
      >
        <TsumeShogiBoardWood />
      </div>
      {coordinates ? (
        <>
          <div
            aria-hidden="true"
            className={cn(
              "relative col-start-2 row-start-1 grid items-center text-center font-semibold text-[0.75rem] leading-none",
              tsumeShogiToneClassNames.boardLettering,
            )}
            style={{
              gridTemplateColumns: `repeat(${crop.files}, minmax(0, 1fr))`,
            }}
          >
            {files.map((file) => (
              <span key={file}>{file}</span>
            ))}
          </div>
          <div
            aria-hidden="true"
            className={cn(
              "relative col-start-3 row-start-2 grid font-semibold text-[0.6875rem] leading-none",
              tsumeShogiToneClassNames.boardLettering,
            )}
            style={{
              gridTemplateRows: `repeat(${crop.ranks}, minmax(0, 1fr))`,
            }}
          >
            {ranks.map((rank) => (
              <span key={rank} className="flex items-center justify-center">
                {formatTsumeShogiRank(rank)}
              </span>
            ))}
          </div>
        </>
      ) : null}
      <div
        ref={squaresRef}
        // 詰み演出は本番と同じくこの要素の中の升ボタンを探す。
        data-board-squares=""
        role="group"
        aria-label="盤"
        className="relative col-start-2 row-start-2 grid"
        style={{
          gridTemplateColumns: `repeat(${crop.files}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${crop.ranks}, minmax(0, 1fr))`,
        }}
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
                tutorialMarkRecallId={undefined}
                spotlit={false}
                disabled={!interactive || interactionDisabled}
                tapHandlers={getTapHandlers(() =>
                  (onSelectSquare ?? ignoreSquare)(square),
                )}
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
          className="pointer-events-none absolute"
          style={{
            ...fadeMaskStyle,
            // 上と右の端の線がマスクで切れないよう、縁まで広げた箱に掛ける。
            inset: `calc(-1 * ${frameWidth}) calc(-1 * ${frameWidth}) calc(-1 * ${fadeHeight}) calc(-1 * ${fadeWidth})`,
          }}
        >
          <div
            className="absolute bottom-0 left-0"
            style={{ top: frameWidth, right: frameWidth }}
          >
            <TsumeShogiBoardLines
              files={crop.files}
              ranks={crop.ranks}
              extension={fadeRatios[frameKind]}
            />
          </div>
        </div>
        {candidateMarks.map(({ square, allowed }) => (
          <span
            key={formatTsumeShogiSquareKey(square)}
            className="pointer-events-none absolute z-10 flex items-center justify-center"
            style={placeOnSquare(square)}
          >
            {}
            <span className="flex size-[52%]">
              <HowToPlayVerdictMark
                verdict={allowed ? "allowed" : "disallowed"}
                placement="board-tag"
              />
            </span>
          </span>
        ))}
        {operatedSquare ? (
          <span
            aria-hidden="true"
            data-operated-square=""
            className={cn(
              "pointer-events-none absolute z-10 border-2",
              tsumeShogiToneClassNames.howToPlayOperatedFrame,
            )}
            style={placeOnSquare(operatedSquare)}
          />
        ) : null}
        {hintedSquare ? (
          <span
            className="pointer-events-none absolute z-10"
            style={placeOnSquare(hintedSquare)}
          >
            {/* 升の中央の駒を隠さないよう、指は升の角に半分外へ出して置く。 */}
            <HowToPlayPressHint
              ground="light"
              outline="square"
              pointer="outside-corner"
            />
          </span>
        ) : null}
        {promotionChoice && promotingPiece ? (
          // 成・不成の選択肢は本番の盤（9筋×9段）の中の位置で置くので、切り出した盤の右上にそろえた本番の盤の大きさの箱に置く。
          <div
            className="pointer-events-none absolute top-0 right-0 z-20 [&>[role=group]]:pointer-events-auto"
            style={{
              width: `${(9 * 100) / crop.files}%`,
              height: `${(9 * 100) / crop.ranks}%`,
            }}
          >
            <TsumeShogiPromotionPicker
              to={promotionChoice.to}
              pieceType={promotingPiece.type}
              optionTapHandlers={{
                promote: getTapHandlers(() =>
                  (onChoosePromotion ?? ignorePromotion)(true),
                ),
                keep: getTapHandlers(() =>
                  (onChoosePromotion ?? ignorePromotion)(false),
                ),
              }}
              optionMarks={
                hintedPromotion === null
                  ? {}
                  : {
                      // 選択肢の下の端の「成」「不成」の字に枠の線をかけないよう、枠は選択肢の外に引く。
                      // 指は字の無い上の角のうち、もう一方の選択肢から離れた外側の角に置く。
                      [hintedPromotion ? "promote" : "keep"]: (
                        <HowToPlayPressHint
                          ground="light"
                          frame="outside"
                          outline="square"
                          pointer="outside-corner"
                          corner={hintedPromotion ? "top-left" : "top-right"}
                        />
                      ),
                    }
              }
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
