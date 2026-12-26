import { useLayoutEffect, useRef } from "react";
import { TutorialCue } from "@/components/TutorialCue";
import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import type { TapHandlers } from "@/components/touch-tap";
import type { TsumeShogiPlayedMove } from "@/games/tsume-shogi/play/use-tsume-shogi-play";
import type {
  TsumeShogiPiece,
  TsumeShogiSquare,
} from "@/games/tsume-shogi/puzzle/position";
import {
  TSUME_SHOGI_SQUARE_HEIGHT,
  TSUME_SHOGI_SQUARE_WIDTH,
} from "@/games/tsume-shogi/ui/board/piece-shape";
import { TsumeShogiPieceGlyph } from "@/games/tsume-shogi/ui/board/TsumeShogiPieceGlyph";
import { pieceMotionSelector } from "@/games/tsume-shogi/ui/board/TsumeShogiPieceGlyph/piece-glyph-frame";
import {
  formatTsumeShogiSquare,
  tsumeShogiPieceNames,
} from "@/games/tsume-shogi/ui/piece-label";
import { tsumeShogiToneClassNames } from "@/games/tsume-shogi/ui/tsume-shogi-tone";
import { prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

export type TsumeShogiSquareHighlight =
  | "selected"
  | "rejected"
  | "promotion-target"
  | "last-move"
  | "refutation"
  | "mated";

const highlightClassNames = {
  selected: tsumeShogiToneClassNames.squareSelected,
  rejected: tsumeShogiToneClassNames.squareRejected,
  "promotion-target": tsumeShogiToneClassNames.squarePromotionTarget,
  "last-move": tsumeShogiToneClassNames.squareLastMove,
  refutation: tsumeShogiToneClassNames.squareRefutation,
  mated: "",
} as const satisfies Record<TsumeShogiSquareHighlight, string>;

const arrivalDurationMs = { attacker: 140, defender: 220 } as const;
const ARRIVAL_EASING = "cubic-bezier(0.2, 0.8, 0.2, 1)";

type TsumeShogiSquareButtonProps = {
  square: TsumeShogiSquare;
  piece: TsumeShogiPiece | null;
  clearGlow: boolean;
  arrivedMove: TsumeShogiPlayedMove | null;
  highlight: TsumeShogiSquareHighlight | null;
  tutorialMarkRecallId: number | null | undefined;
  spotlit: boolean;
  disabled: boolean;
  tapHandlers: TapHandlers;
  pieceCovered: boolean;
};

function useArrivalAnimation(arrivedMove: TsumeShogiPlayedMove | null) {
  const pieceRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const element = pieceRef.current?.querySelector(pieceMotionSelector);
    if (
      !arrivedMove ||
      !element ||
      typeof element.animate !== "function" ||
      prefersReducedMotion()
    ) {
      return;
    }

    const { move, side } = arrivedMove;
    // 盤は左が9筋なので、筋が大きいほど左にある。
    const keyframes: Keyframe[] =
      move.kind === "board"
        ? [
            {
              transform: `translate(${(move.to.file - move.from.file) * TSUME_SHOGI_SQUARE_WIDTH}px, ${(move.from.rank - move.to.rank) * TSUME_SHOGI_SQUARE_HEIGHT}px)`,
            },
            { transform: "translate(0px, 0px)" },
          ]
        : [
            { opacity: 0, transform: "scale(0.8)" },
            { opacity: 1, transform: "scale(1)" },
          ];
    const animation = element.animate(keyframes, {
      duration: arrivalDurationMs[side],
      easing: ARRIVAL_EASING,
    });
    return () => animation.cancel();
  }, [arrivedMove]);

  return pieceRef;
}

export function TsumeShogiSquareButton({
  square,
  piece,
  clearGlow,
  arrivedMove,
  highlight,
  tutorialMarkRecallId,
  spotlit,
  disabled,
  tapHandlers,
  pieceCovered,
}: TsumeShogiSquareButtonProps) {
  const pieceRef = useArrivalAnimation(arrivedMove);
  const pieceLabel = piece
    ? ` ${piece.side === "attacker" ? "攻方" : "玉方"}の${tsumeShogiPieceNames[piece.type]}`
    : "";
  const selectable = piece?.side === "attacker";
  const selected = highlight === "selected" || highlight === "rejected";

  return (
    <button
      type="button"
      aria-label={`${formatTsumeShogiSquare(square)}${pieceLabel}`}
      aria-pressed={selectable ? selected : undefined}
      // 操作を受け付けない間も升にフォーカスを残す。
      aria-disabled={disabled || undefined}
      data-file={square.file}
      data-rank={square.rank}
      data-mated-king={highlight === "mated" ? "" : undefined}
      onPointerUp={tapHandlers.onPointerUp}
      onClick={tapHandlers.onClick}
      className={cn(
        "relative flex min-h-0 min-w-0 touch-manipulation select-none items-center justify-center outline-none transition-colors duration-(--duration-fast) focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 aria-disabled:cursor-default",
        tsumeShogiToneClassNames.focusRing,
        highlight && highlightClassNames[highlight],
      )}
    >
      {clearGlow && (
        <span
          data-clear-glow=""
          className={cn(
            "pointer-events-none absolute inset-0 opacity-0",
            tsumeShogiToneClassNames.clearGlow,
          )}
        />
      )}
      {piece && (
        <span
          // 着手ごとに到着演出の対象を作り直すため、手をキーにする。
          key={arrivedMove ? JSON.stringify(arrivedMove.move) : "still"}
          ref={pieceRef}
          data-piece=""
          data-selected-piece={selected ? "" : undefined}
          className={cn(
            // 升の線は升の地の上に重ねて描くので、駒はその線より前に出す。
            "absolute inset-0 z-1 flex items-center justify-center transition-transform duration-(--duration-fast)",
            // 持ち上げた駒と影は隣の升へはみ出すので、隣の駒より前に出す。
            selected && "z-2",
            highlight === "mated" && tsumeShogiToneClassNames.matedPieceTilt,
          )}
        >
          <TsumeShogiPieceGlyph
            type={piece.type}
            side={piece.side}
            size="board"
            // 成・不成の選択肢の下に隠れる駒は、持ち上げると影だけがはみ出すので、置いたままにする。
            lifted={selected && !pieceCovered}
          />
        </span>
      )}
      <TutorialSpotlight active={spotlit} className="inset-0" />
      {tutorialMarkRecallId !== undefined && (
        <span className="pointer-events-none absolute inset-0 z-10">
          <TutorialCue kind="mark" recallId={tutorialMarkRecallId} />
        </span>
      )}
    </button>
  );
}
