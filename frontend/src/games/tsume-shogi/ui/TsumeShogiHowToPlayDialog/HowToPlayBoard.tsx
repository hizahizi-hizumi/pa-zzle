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
import {
  findTsumeShogiBoardPiece,
  getTsumeShogiSquareHighlight,
  TSUME_SHOGI_SELECTED_PIECE_GLYPH_SELECTOR,
} from "@/games/tsume-shogi/ui/board/TsumeShogiBoard";
import { TsumeShogiBoardWood } from "@/games/tsume-shogi/ui/board/TsumeShogiBoardWood";
import { TsumeShogiCoordinateLabel } from "@/games/tsume-shogi/ui/board/TsumeShogiCoordinateLabel";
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
  boardPieceIds: ReadonlyMap<string, string>;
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

const squareHeight = "calc(var(--tsume-shogi-figure-square) * 386 / 352)";
export const TSUME_SHOGI_FIGURE_LABELED_FRAME_MAX_PX = 21;

const frameWidths = {
  labeled: `clamp(16px, calc(var(--tsume-shogi-figure-square) * 0.34), ${TSUME_SHOGI_FIGURE_LABELED_FRAME_MAX_PX}px)`,
  plain: "clamp(3px, calc(var(--tsume-shogi-figure-square) * 0.16), 6px)",
} as const;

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
  boardPieceIds,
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
  const gridStyle = {
    "--board-thickness": "0px",
    "--how-to-play-unit": "var(--tsume-shogi-figure-square)",
    gridTemplateColumns: `${fadeWidth} calc(var(--tsume-shogi-figure-square) * ${crop.files}) ${frameWidth}`,
    gridTemplateRows: `${frameWidth} calc(${squareHeight} * ${crop.ranks}) ${fadeHeight} 0px`,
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
    <div className="relative isolate grid w-fit" style={gridStyle}>
      { }
      <div
        aria-hidden="true"
        className="pointer-events-none col-start-1 col-end-4 row-start-1 row-end-5 grid grid-cols-subgrid grid-rows-subgrid"
        style={createFadeMaskStyle(fadeWidth, fadeHeight)}
      >
        <TsumeShogiBoardWood />
        <div
          className="col-start-1 row-start-2 grid"
          style={{ gridTemplateRows: `repeat(${crop.ranks}, minmax(0, 1fr))` }}
        >
          {ranks.map((rank) => (
            <span
              key={rank}
              className={cn(
                "border-r border-b",
                rank === 1 && "border-t",
                tsumeShogiToneClassNames.boardLine,
              )}
            />
          ))}
        </div>
        <div
          className="col-start-2 row-start-3 grid"
          style={{
            gridTemplateColumns: `repeat(${crop.files}, minmax(0, 1fr))`,
          }}
        >
          {files.map((file) => (
            <span
              key={file}
              className={cn("border-r", tsumeShogiToneClassNames.boardLine)}
            />
          ))}
        </div>
        <span
          className={cn(
            "col-start-1 row-start-3 border-r",
            tsumeShogiToneClassNames.boardLine,
          )}
        />
      </div>
      {coordinates ? (
        <>
          <div
            aria-hidden="true"
            className={cn(
              "relative col-start-2 row-start-1 grid items-center text-[0.75rem] leading-none",
              tsumeShogiToneClassNames.coordinate,
            )}
            style={{
              gridTemplateColumns: `repeat(${crop.files}, minmax(0, 1fr))`,
            }}
          >
            {files.map((file) => (
              <TsumeShogiCoordinateLabel key={file} text={String(file)} />
            ))}
          </div>
          <div
            aria-hidden="true"
            className={cn(
              "relative col-start-3 row-start-2 grid text-[0.75rem] leading-none",
              tsumeShogiToneClassNames.coordinate,
            )}
            style={{
              gridTemplateRows: `repeat(${crop.ranks}, minmax(0, 1fr))`,
            }}
          >
            {ranks.map((rank) => (
              <span key={rank} className="flex items-center justify-center">
                <TsumeShogiCoordinateLabel text={formatTsumeShogiRank(rank)} />
              </span>
            ))}
          </div>
        </>
      ) : null}
      <div
        ref={squaresRef}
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
                pieceId={
                  boardPieceIds.get(formatTsumeShogiSquareKey(square)) ?? null
                }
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
                onLeftEdge={false}
                onTopEdge={rank === 1}
              />
            );
          }),
        )}
        {crop.files >= 4 && crop.ranks >= 4 ? (
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute size-[clamp(3px,calc(var(--tsume-shogi-figure-square)*0.08),4px)] -translate-1/2 rounded-full",
              tsumeShogiToneClassNames.boardStar,
            )}
            style={{
              left: `${((crop.files - 3) * 100) / crop.files}%`,
              top: `${(3 * 100) / crop.ranks}%`,
            }}
          />
        ) : null}
        {candidateMarks.map(({ square, allowed }) => (
          <span
            key={formatTsumeShogiSquareKey(square)}
            className="pointer-events-none absolute z-10 flex items-center justify-center"
            style={placeOnSquare(square)}
          >
            { }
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
              "pointer-events-none absolute border-2",
              tsumeShogiToneClassNames.howToPlayOperatedFrame,
            )}
            style={placeOnSquare(operatedSquare)}
          />
        ) : null}
        {hintedSquare ? (
          <span
            className="pointer-events-none absolute"
            style={placeOnSquare(hintedSquare)}
          >
            { }
            <HowToPlayPressHint
              ground="light"
              outline="square"
              pointer="outside-corner"
            />
          </span>
        ) : null}
        {promotionChoice && promotingPiece ? (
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
