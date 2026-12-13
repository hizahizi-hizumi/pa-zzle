import type { CSSProperties, ReactNode } from "react";

import type { FukumenzanSelection } from "@/games/fukumenzan/play/fukumenzan-play-state";
import {
  type FukumenzanDigit,
  type FukumenzanPuzzleState,
  fukumenzanDigits,
} from "@/games/fukumenzan/puzzle/state";
import { FukumenzanCardFace } from "@/games/fukumenzan/ui/board/FukumenzanCardFace";
import {
  type FukumenzanCardDrag,
  type FukumenzanInputHandlers,
  fukumenzanDropTargetAttributes,
} from "@/games/fukumenzan/ui/board/use-fukumenzan-input";
import { fukumenzanToneClassNames } from "@/games/fukumenzan/ui/fukumenzan-tone";
import { cn } from "@/lib/utils";

type FukumenzanCardRowProps = {
  puzzleState: FukumenzanPuzzleState;
  selection: FukumenzanSelection;
  drag: FukumenzanCardDrag | null;
  interactionDisabled: boolean;
  notesMode: boolean;
  getCardHandlers: (digit: FukumenzanDigit) => FukumenzanInputHandlers;
  getEmptySlotHandlers: (digit: FukumenzanDigit) => FukumenzanInputHandlers;
  hint?: { digit: FukumenzanDigit; content: ReactNode } | null;
  shownDigits?: readonly FukumenzanDigit[];
  scrollLock?: "all-slots" | "cards";
  layout?: "fit" | "example";
};

const slotClassName =
  "relative flex h-full min-w-0 select-none items-center justify-center [-webkit-touch-callout:none] [container-type:size] rounded-[14%] outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid";

export function FukumenzanCardRow({
  puzzleState,
  selection,
  drag,
  interactionDisabled,
  getCardHandlers,
  getEmptySlotHandlers,
  hint = null,
  shownDigits = fukumenzanDigits,
  scrollLock = "all-slots",
  layout = "fit",
  notesMode,
}: FukumenzanCardRowProps) {
  const writtenDigits =
    notesMode && selection?.kind === "letter"
      ? (puzzleState.candidateDigits[selection.letter] ?? [])
      : [];
  const writingBlocked =
    notesMode &&
    selection?.kind === "letter" &&
    puzzleState.placedDigits[selection.letter] !== null;

  return (
    <div
      role="group"
      aria-label="札"
      {...fukumenzanDropTargetAttributes.cardRow}
      className={cn(
        "grid",
        layout === "fit"
          ? [
              "auto-rows-[3.25rem] grid-cols-5 gap-1.5",
              shownDigits.length > 5 &&
                "sm:auto-rows-[4.5rem] sm:grid-cols-10 sm:gap-2",
            ]
          : 
            "grid-cols-[repeat(var(--fukumenzan-card-columns),var(--fukumenzan-example-card-width))] auto-rows-(--fukumenzan-example-card-height) justify-center gap-(--fukumenzan-example-card-gap) sm:grid-cols-[repeat(var(--fukumenzan-card-columns-wide),var(--fukumenzan-example-card-width))]",
      )}
      style={
        layout === "example"
          ? ({
              "--fukumenzan-card-columns": Math.min(shownDigits.length, 5),
              "--fukumenzan-card-columns-wide": shownDigits.length,
            } as CSSProperties)
          : undefined
      }
    >
      {shownDigits.map((digit) => {
        const hintContent = hint?.digit === digit ? hint.content : null;
        const written = writtenDigits.includes(digit);
        if (puzzleState.placedDigits.includes(digit)) {
          return (
            <button
              key={digit}
              type="button"
              aria-label={
                written
                  ? `${digit} の札の場所（候補に書いた）`
                  : `${digit} の札の場所`
              }
              aria-disabled={interactionDisabled}
              className={cn(
                slotClassName,
                fukumenzanToneClassNames.selection,
                "border-2 border-dashed",
                fukumenzanToneClassNames.cardSlot,
                scrollLock === "cards" ? "touch-manipulation" : "touch-none",
              )}
              {...getEmptySlotHandlers(digit)}
            >
              {notesMode && (
                <PencilDigit digit={digit} written={written} used />
              )}
              {hintContent}
            </button>
          );
        }
        const selected =
          selection?.kind === "card" && selection.digit === digit;
        const lifted =
          drag !== null && drag.fromLetter === null && drag.digit === digit;
        return (
          <button
            key={digit}
            type="button"
            aria-label={
              written ? `${digit} の札（候補に書いた）` : `${digit} の札`
            }
            aria-pressed={selected}
            aria-disabled={interactionDisabled || writingBlocked}
            className={cn(
              slotClassName,
              "touch-none",
              fukumenzanToneClassNames.selection,
              selected && "-translate-y-1 outline-3 outline-solid",
            )}
            {...getCardHandlers(digit)}
          >
            {notesMode ? (
              <PencilDigit
                digit={digit}
                written={written}
                lifted={lifted}
                blocked={writingBlocked}
              />
            ) : (
              <FukumenzanCardFace digit={digit} lifted={lifted} />
            )}
            {hintContent}
          </button>
        );
      })}
    </div>
  );
}

type PencilDigitProps = {
  digit: FukumenzanDigit;
  written: boolean;
  used?: boolean;
  lifted?: boolean;
  blocked?: boolean;
};

function PencilDigit({
  digit,
  written,
  used = false,
  lifted = false,
  blocked = false,
}: PencilDigitProps) {
  return (
    <span
      className={cn(
        "flex size-full items-center justify-center rounded-[14%] font-sans font-medium leading-none tabular-nums [font-size:min(52cqh,70cqw)]",
        fukumenzanToneClassNames.pencilCard,
        written && fukumenzanToneClassNames.candidateFill,
        used ? "opacity-30" : "border border-dashed",
        (lifted || blocked) && "opacity-35",
      )}
    >
      {digit}
    </span>
  );
}
