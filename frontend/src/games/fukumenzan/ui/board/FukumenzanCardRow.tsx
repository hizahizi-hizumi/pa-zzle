import type { ReactNode } from "react";

import { PlayKey } from "@/components/PlayKey";
import { PlayKeyPad } from "@/components/PlayKeyPad";
import { playPartStyles } from "@/components/play-part-styles";
import type { FukumenzanSelection } from "@/games/fukumenzan/play/fukumenzan-play-state";
import {
  type FukumenzanDigit,
  type FukumenzanPuzzleState,
  fukumenzanDigits,
} from "@/games/fukumenzan/puzzle/state";
import {
  type FukumenzanCardDrag,
  type FukumenzanInputHandlers,
  fukumenzanDropTargetAttributes,
} from "@/games/fukumenzan/ui/board/use-fukumenzan-input";
import { cn } from "@/lib/utils";

type FukumenzanCardRowProps = {
  letters: readonly string[];
  puzzleState: FukumenzanPuzzleState;
  selection: FukumenzanSelection;
  drag: FukumenzanCardDrag | null;
  interactionDisabled?: boolean;
  notesMode: boolean;
  getCardHandlers: (digit: FukumenzanDigit) => FukumenzanInputHandlers;
  getEmptySlotHandlers: (digit: FukumenzanDigit) => FukumenzanInputHandlers;
  hint?: { digit: FukumenzanDigit; content: ReactNode } | null;
  shownDigits?: readonly FukumenzanDigit[];
  scrollLock?: "all-slots" | "cards";
  size?: "play" | "compact";
};

const MAX_KEYS_PER_ROW = 6;

export function FukumenzanCardRow({
  letters,
  puzzleState,
  selection,
  drag,
  interactionDisabled = false,
  getCardHandlers,
  getEmptySlotHandlers,
  hint = null,
  shownDigits = fukumenzanDigits,
  scrollLock = "all-slots",
  size = "play",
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

  function renderKey(digit: FukumenzanDigit) {
    const ownerLetter =
      letters[puzzleState.placedDigits.indexOf(digit)] ?? null;
    const used = ownerLetter !== null;
    const written = writtenDigits.includes(digit);
    const placedInSelection =
      used &&
      selection?.kind === "letter" &&
      puzzleState.placedDigits[selection.letter] === digit;
    const picked =
      written ||
      placedInSelection ||
      (selection?.kind === "card" && selection.digit === digit);
    // 札の入った文字を選んでいる間、その札の場所は押すと札を戻せるので、ほかの札だけを薄くする。
    const blocked = writingBlocked && used && !placedInSelection;
    const lifted =
      drag !== null && drag.fromLetter === null && drag.digit === digit;
    const place = used ? "札の場所" : "札";
    return (
      <div
        key={digit}
        // 札は押すほかに運べるので、押す・運ぶの操作はキーを包む要素で受ける。
        className={cn(
          "grid select-none [-webkit-touch-callout:none]",
          used && scrollLock === "cards" ? "touch-manipulation" : "touch-none",
        )}
        {...(used ? getEmptySlotHandlers(digit) : getCardHandlers(digit))}
      >
        <PlayKey
          accessibleName={`${digit} の${place}${written ? "（候補に書いた）" : ""}`}
          state={picked ? "picked" : used ? "spent" : undefined}
          disabled={interactionDisabled || (!used && writingBlocked)}
          className={cn(
            size === "play" ? "h-12.5" : "h-11",
            notesMode
              ? "text-[1.0625rem]"
              : size === "play"
                ? "text-[1.625rem]"
                : "text-[1.375rem]",
          )}
          overlay={hint?.digit === digit ? hint.content : null}
          onClick={ignoreKeyPress}
        >
          {used && (
            <span
              aria-hidden="true"
              className={cn(
                "absolute flex size-0 items-center justify-center text-[0.8125rem]",
                size === "play" ? "top-3 left-2.5" : "top-2.5 left-1.5",
                playPartStyles.given,
                "font-medium",
                blocked && "opacity-35",
              )}
            >
              {ownerLetter}
            </span>
          )}
          <span
            className={cn(
              used && !picked && [playPartStyles.done, "font-semibold"],
              (lifted || blocked) && "opacity-35",
            )}
          >
            {digit}
          </span>
        </PlayKey>
      </div>
    );
  }

  return (
    <div {...fukumenzanDropTargetAttributes.cardRow}>
      <PlayKeyPad
        legend="札"
        columns={
          shownDigits.length > MAX_KEYS_PER_ROW
            ? Math.ceil(shownDigits.length / 2)
            : shownDigits.length
        }
      >
        {shownDigits.map(renderKey)}
      </PlayKeyPad>
    </div>
  );
}

function ignoreKeyPress() {}
