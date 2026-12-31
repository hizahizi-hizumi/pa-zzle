import { useLayoutEffect, useRef } from "react";
import { TutorialCue } from "@/components/TutorialCue";
import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import type { TapHandlers } from "@/components/touch-tap";
import type { TsumeShogiPlayedMove } from "@/games/tsume-shogi/play/use-tsume-shogi-play";
import type {
  TsumeShogiPiece,
  TsumeShogiSquare,
} from "@/games/tsume-shogi/puzzle/position";
import { getTsumeShogiMoveMs } from "@/games/tsume-shogi/ui/board/piece-move-timing";
import {
  TSUME_SHOGI_SQUARE_HEIGHT,
  TSUME_SHOGI_SQUARE_WIDTH,
} from "@/games/tsume-shogi/ui/board/piece-shape";
import { TsumeShogiPieceGlyph } from "@/games/tsume-shogi/ui/board/TsumeShogiPieceGlyph";
import {
  getPiecePose,
  pieceMotionSelector,
} from "@/games/tsume-shogi/ui/board/TsumeShogiPieceGlyph/piece-glyph-frame";
import {
  formatTsumeShogiSquare,
  tsumeShogiPieceNames,
} from "@/games/tsume-shogi/ui/piece-label";
import { tsumeShogiToneClassNames } from "@/games/tsume-shogi/ui/tsume-shogi-tone";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

export type TsumeShogiSquareHighlight =
  | "selected"
  | "rejected"
  | "promotion-target"
  | "last-move"
  | "wrong-check"
  | "mated";

const highlightClassNames = {
  selected: "",
  rejected: tsumeShogiToneClassNames.squareRejected,
  "promotion-target": tsumeShogiToneClassNames.squarePromotionTarget,
  "last-move": tsumeShogiToneClassNames.squareLastMove,
  "wrong-check": tsumeShogiToneClassNames.squareWrongCheck,
  mated: "",
} as const satisfies Record<TsumeShogiSquareHighlight, string>;

type TsumeShogiSquareButtonProps = {
  square: TsumeShogiSquare;
  piece: TsumeShogiPiece | null;
  arrivedMove: TsumeShogiPlayedMove | null;
  highlight: TsumeShogiSquareHighlight | null;
  mated: boolean;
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
    // 自分の駒は、押した升へ瞬時に移す。どの駒が動いたかを目で追う要があるのは、玉方の応手だけ。
    if (
      arrivedMove?.side !== "defender" ||
      arrivedMove.move.kind === "drop" ||
      !element ||
      typeof element.animate !== "function" ||
      prefersReducedMotion()
    ) {
      return;
    }

    const { move } = arrivedMove;
    // 盤は左が9筋なので、筋が大きいほど左にある。
    const offset = {
      x: (move.to.file - move.from.file) * TSUME_SHOGI_SQUARE_WIDTH,
      y: (move.from.rank - move.to.rank) * TSUME_SHOGI_SQUARE_HEIGHT,
    };
    const animation = element.animate(
      [
        { transform: getPiecePose({ lifted: false, offset }) },
        { transform: getPiecePose({ lifted: false }) },
      ],
      {
        duration: getTsumeShogiMoveMs(move),
        easing: MOTION_EASING.settle,
      },
    );
    return () => animation.cancel();
  }, [arrivedMove]);

  return pieceRef;
}

export function TsumeShogiSquareButton({
  square,
  piece,
  arrivedMove,
  highlight,
  mated,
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
  // 詰んだら盤と駒だけを残すので、色は升の地と分けて描き、消せるようにする。
  const clearedAwayHighlight = mated && highlight === "last-move";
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
      onPointerUp={tapHandlers.onPointerUp}
      onClick={tapHandlers.onClick}
      className={cn(
        "relative flex min-h-0 min-w-0 touch-manipulation select-none items-center justify-center outline-none focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 aria-disabled:cursor-default",
        tsumeShogiToneClassNames.focusRing,
        highlight && !clearedAwayHighlight && highlightClassNames[highlight],
      )}
    >
      {clearedAwayHighlight && (
        <span
          data-clear="vanish"
          className={cn(
            "absolute inset-0",
            highlightClassNames["last-move"],
            "group-data-cleared/clear:opacity-0",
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
            "absolute inset-0 z-1 flex items-center justify-center",
            // 持ち上げた駒と影は隣の升へはみ出すので、隣の駒より前に出す。
            selected && "z-2",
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
