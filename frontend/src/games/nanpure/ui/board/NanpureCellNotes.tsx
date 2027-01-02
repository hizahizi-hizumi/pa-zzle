import { RuleSwap } from "@/components/RuleSwap";
import {
  NANPURE_DIGITS,
  type NanpureDigit,
} from "@/games/nanpure/puzzle/board";
import type { NanpureNotes } from "@/games/nanpure/session/session";
import { cn } from "@/lib/utils";

export type NanpureCellNotesSize = "board" | "figure";

type NanpureCellNotesProps = {
  notes: NanpureNotes[number];
  selectedValue: NanpureDigit | null;
  size: NanpureCellNotesSize;
};

const textSizeClassNames: Record<NanpureCellNotesSize, string> = {
  board: "text-[3.33cqw]",
  figure: "text-[calc(var(--nanpure-figure-cell)*0.3)]",
};

/** メモの字はどれも小さく、同じ色味のままでは見比べないと探せないので、選んだ数字は濃く、ほかは灰色に寄せて薄くする。 */
const highlightedNoteClassName =
  "font-bold text-[color-mix(in_oklab,var(--play-own-color)_85%,black)]";
const recededNoteClassName = "text-play-given/72";

export function NanpureCellNotes({
  notes,
  selectedValue,
  size,
}: NanpureCellNotesProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        // 文字サイズのクラスは後ろに置くと cn が leading-none を外すため、先に置く。
        textSizeClassNames[size],
        "grid size-[90%] grid-cols-3 grid-rows-3 place-items-center leading-none font-medium text-play-memo",
      )}
    >
      {NANPURE_DIGITS.map((digit) => (
        <span
          key={digit}
          className={cn(
            "relative size-full",
            selectedValue !== null &&
              (selectedValue === digit
                ? highlightedNoteClassName
                : recededNoteClassName),
          )}
        >
          <RuleSwap
            swapKey={notes.includes(digit) ? "noted" : "empty"}
            value={notes.includes(digit)}
            className="grid place-items-center"
          >
            {(noted) => (noted ? digit : "")}
          </RuleSwap>
        </span>
      ))}
    </span>
  );
}
