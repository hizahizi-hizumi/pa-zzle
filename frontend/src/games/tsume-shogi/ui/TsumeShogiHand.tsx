import { type ReactNode, useRef } from "react";
import { TutorialCue } from "@/components/TutorialCue";
import { useTouchTap } from "@/components/touch-tap";
import {
  type TsumeShogiHand as TsumeShogiHandCounts,
  type TsumeShogiHandPieceType,
  tsumeShogiHandPieceTypes,
} from "@/games/tsume-shogi/puzzle/position";
import type { TsumeShogiRejection } from "@/games/tsume-shogi/session/session";
import { TsumeShogiPieceGlyph } from "@/games/tsume-shogi/ui/board/TsumeShogiPieceGlyph";
import { pieceMotionSelector } from "@/games/tsume-shogi/ui/board/TsumeShogiPieceGlyph/piece-glyph-frame";
import { tsumeShogiHandPieceNames } from "@/games/tsume-shogi/ui/piece-label";
import { TsumeShogiEmptyHand } from "@/games/tsume-shogi/ui/TsumeShogiHand/TsumeShogiEmptyHand";
import { TsumeShogiKomadai } from "@/games/tsume-shogi/ui/TsumeShogiHand/TsumeShogiKomadai";
import { tsumeShogiToneClassNames } from "@/games/tsume-shogi/ui/tsume-shogi-tone";
import { useRejectedPieceFeedback } from "@/games/tsume-shogi/ui/use-rejected-piece-feedback";
import { cn } from "@/lib/utils";

export type TsumeShogiHandAvailability =
  | "available"
  | "waiting"
  | "unavailable";

type TsumeShogiHandProps = {
  hand: TsumeShogiHandCounts;
  selectedPieceType: TsumeShogiHandPieceType | null;
  availability: TsumeShogiHandAvailability;
  rejection: TsumeShogiRejection | null;
  leadingAction?: ReactNode;
  status?: ReactNode;
  tutorialMark?: {
    pieceType: TsumeShogiHandPieceType;
    recallId: number | null;
  } | null;
  hint?: { pieceType: TsumeShogiHandPieceType; mark: ReactNode } | null;
  onSelectHandPiece: (pieceType: TsumeShogiHandPieceType) => void;
};

const MAX_FULL_SIZE_PIECE_TYPES = 4;

const selectedHandPieceGlyphSelector = `[aria-pressed="true"] ${pieceMotionSelector}`;

export function TsumeShogiHand({
  hand,
  selectedPieceType,
  availability,
  rejection,
  leadingAction,
  status,
  tutorialMark = null,
  hint = null,
  onSelectHandPiece,
}: TsumeShogiHandProps) {
  const { getTapHandlers } = useTouchTap();
  const piecesRef = useRef<HTMLDivElement>(null);

  const rejectedPieceFlashing = useRejectedPieceFeedback(
    rejection,
    piecesRef,
    selectedHandPieceGlyphSelector,
  );

  const pieceTypes = tsumeShogiHandPieceTypes.filter((type) => hand[type] > 0);
  const compact = pieceTypes.length > MAX_FULL_SIZE_PIECE_TYPES;

  return (
    <TsumeShogiKomadai
      empty={pieceTypes.length === 0}
      leadingAction={leadingAction}
      status={status}
    >
      <div
        ref={piecesRef}
        role="group"
        aria-label="攻方の持駒"
        className={cn(
          "flex min-w-0 flex-1 transition-opacity duration-(--duration-fast)",
          availability === "unavailable" && "opacity-40",
        )}
      >
        {pieceTypes.length === 0 && <TsumeShogiEmptyHand />}
        {pieceTypes.map((type) => {
          const selected = selectedPieceType === type;
          const tapHandlers = getTapHandlers(() => onSelectHandPiece(type));
          return (
            <button
              key={type}
              type="button"
              aria-label={`${tsumeShogiHandPieceNames[type]} ${hand[type]}枚`}
              aria-pressed={selected}
              aria-disabled={availability !== "available" || undefined}
              onPointerUp={tapHandlers.onPointerUp}
              onClick={tapHandlers.onClick}
              className={cn(
                // 枚数が変わっても駒の位置がずれないよう、1枚でも枚数の字の幅を右に空ける。
                "relative flex h-full min-w-0 flex-[0_1_calc(var(--hand-piece-size)*1.39)] touch-manipulation select-none items-center justify-center pr-2 outline-none transition-colors duration-(--duration-fast) focus-visible:outline-2 focus-visible:outline-solid aria-disabled:cursor-default",
                tsumeShogiToneClassNames.focusRing,
                tsumeShogiToneClassNames.handHover,
                selected &&
                  rejectedPieceFlashing &&
                  tsumeShogiToneClassNames.handRejected,
              )}
            >
              <TsumeShogiPieceGlyph
                type={type}
                side="attacker"
                size={compact ? "hand-compact" : "hand"}
                lifted={selected}
              />
              {hand[type] > 1 && (
                <span
                  className={cn(
                    // 桁が増えても駒台の外へ出ないよう、右端をそろえる。
                    "absolute top-[calc(50%+var(--hand-piece-size)*0.28)] -translate-y-1/2 text-[0.8125rem] leading-none",
                    compact ? "right-0" : "right-1",
                    tsumeShogiToneClassNames.handCount,
                  )}
                >
                  {hand[type]}
                </span>
              )}
              {tutorialMark?.pieceType === type && (
                <TutorialCue kind="pointer" recallId={tutorialMark.recallId} />
              )}
              {hint?.pieceType === type && hint.mark}
            </button>
          );
        })}
      </div>
    </TsumeShogiKomadai>
  );
}
