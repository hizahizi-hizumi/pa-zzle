import type { CSSProperties, ReactNode } from "react";

import type { FukumenzanSelection } from "@/games/fukumenzan/play/use-fukumenzan-play";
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
  getCardHandlers: (digit: FukumenzanDigit) => FukumenzanInputHandlers;
  getEmptySlotHandlers: () => FukumenzanInputHandlers;
  /** 遊び方の例で、札かその札の空いた場所に重ねる、押す所の手がかり。 */
  hint?: { digit: FukumenzanDigit; content: ReactNode } | null;
  /** 遊び方の例で見せる札。渡さなければ10枚を並べる。 */
  shownDigits?: readonly FukumenzanDigit[];
  /**
   * 指のスクロールを止める所。渡さなければ札と空いた場所の全部で止める。
   * `cards` は運べる札だけで止め、押すだけの空いた場所では止めない（遊び方の例）。
   */
  scrollLock?: "all-slots" | "cards";
  /**
   * 札の段の組み方。
   * - `fit`: 画面の幅で決める（スマホの幅では2段、広い画面では1段）。
   * - `example`: 遊び方の例と図。札の大きさと間は例の根が CSS 変数で渡し、見せる札を中央にそろえて並べる。
   */
  layout?: "fit" | "example";
};

const slotClassName =
  "relative flex h-full min-w-0 select-none items-center justify-center [-webkit-touch-callout:none] [container-type:size] rounded-[14%] outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid";

/**
 * 0〜9 の札を、数字の順に決まった場所へ並べる。スマホの幅では 0〜4 と 5〜9 の2段、広い画面では1段にする。
 * 文字に入れた札は列から抜け、その場所は空いた枠になる。
 * 文字を選んでいる間は、その文字に × を付けた札に × を描く。
 */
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
}: FukumenzanCardRowProps) {
  const crossedDigits =
    selection?.kind === "letter"
      ? (puzzleState.crossedDigits[selection.letter] ?? [])
      : [];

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
              // 1段に10枚だと 320px の幅で札が約26px と押しにくいので、狭い画面では2段にして札の幅を指の大きさに近づける。
              shownDigits.length > 5 &&
                "sm:auto-rows-[4.5rem] sm:grid-cols-10 sm:gap-2",
            ]
          : // 札の大きさと間は、遊び方の例の根（`--fukumenzan-example-card-*`）が決める。
            "grid-cols-[repeat(var(--fukumenzan-card-columns),var(--fukumenzan-example-card-width))] auto-rows-(--fukumenzan-example-card-height) justify-center gap-(--fukumenzan-example-card-gap) sm:grid-cols-[repeat(var(--fukumenzan-card-columns-wide),var(--fukumenzan-example-card-width))]",
      )}
      style={
        layout === "example"
          ? ({
              // スマホの幅では本番と同じく1段に5枚まで、広い画面では本番と同じく1段に並べる。
              "--fukumenzan-card-columns": Math.min(shownDigits.length, 5),
              "--fukumenzan-card-columns-wide": shownDigits.length,
            } as CSSProperties)
          : undefined
      }
    >
      {shownDigits.map((digit) => {
        const hintContent = hint?.digit === digit ? hint.content : null;
        if (puzzleState.placedDigits.includes(digit)) {
          return (
            <button
              key={digit}
              type="button"
              aria-label={`${digit} の札の場所`}
              aria-disabled={interactionDisabled}
              className={cn(
                slotClassName,
                fukumenzanToneClassNames.selection,
                "border-2 border-dashed",
                fukumenzanToneClassNames.cardSlot,
                scrollLock === "cards" ? "touch-manipulation" : "touch-none",
              )}
              {...getEmptySlotHandlers()}
            >
              {hintContent}
            </button>
          );
        }
        const crossed = crossedDigits.includes(digit);
        const selected =
          selection?.kind === "card" && selection.digit === digit;
        return (
          <button
            key={digit}
            type="button"
            aria-label={crossed ? `${digit} の札（×）` : `${digit} の札`}
            aria-pressed={selected}
            aria-disabled={interactionDisabled}
            className={cn(
              slotClassName,
              "touch-none",
              fukumenzanToneClassNames.selection,
              selected && "-translate-y-1 outline-3 outline-solid",
            )}
            {...getCardHandlers(digit)}
          >
            <FukumenzanCardFace
              digit={digit}
              crossed={crossed}
              lifted={
                drag !== null &&
                drag.fromLetter === null &&
                drag.digit === digit
              }
            />
            {hintContent}
          </button>
        );
      })}
    </div>
  );
}
