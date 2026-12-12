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
  /** メモの切り替え。オンの間は、札を鉛筆で書く数字として描き、空いた所にも入っている数字を淡く書いて押せるようにする。 */
  notesMode: boolean;
  getCardHandlers: (digit: FukumenzanDigit) => FukumenzanInputHandlers;
  getEmptySlotHandlers: (digit: FukumenzanDigit) => FukumenzanInputHandlers;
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
 * メモがオンの間は、札を厚紙の面でなく、点線の縁の中に細い字で書いた鉛筆の数字として描き、押すと候補を書くと分かるようにする。
 * 文字を選んでいれば、その文字に書いた候補の数字に盤面の候補と同じ地を敷く。ほかの文字に入っている数字は、空いた所に淡く
 * 書き、押して候補を書くか消せるようにする。札の入った文字を選んでいる間は候補を書けないので、鉛筆の札を淡くして押せない
 * 姿にする（押しても何もしない）。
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
  /** 選んだ文字に候補として書いてある数字。盤面の候補と同じ地を敷く。 */
  written: boolean;
  /** ほかの文字に入っている数字。空いた所に淡く書く。 */
  used?: boolean;
  lifted?: boolean;
  /** 札の入った文字を選んでいて、候補を書けない。縁ごと淡くする。 */
  blocked?: boolean;
};

/** メモの間の札。厚紙の面の代わりに、点線の縁の中に盤面の候補と同じ細い字で書いた、鉛筆の数字。 */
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
