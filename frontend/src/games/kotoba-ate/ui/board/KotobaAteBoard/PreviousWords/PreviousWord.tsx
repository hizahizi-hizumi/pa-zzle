import type { ReactNode } from "react";
import { kotobaAteSlotIndexes } from "@/games/kotoba-ate/puzzle/draft";
import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";
import type { KotobaAteWord } from "@/games/kotoba-ate/puzzle/word";
import { KotobaAteKanaText } from "@/games/kotoba-ate/ui/board/KotobaAteBoard/KotobaAteKanaText";
import { kanaFadeClassName } from "@/games/kotoba-ate/ui/board/kana-change-motion";
import { kotobaAteWordMarkAppearances } from "@/games/kotoba-ate/ui/mark-appearance";
import { describeKotobaAteKana } from "@/games/kotoba-ate/ui/mark-names";
import { cn } from "@/lib/utils";

type PreviousWordProps = {
  name: string;
  word: KotobaAteWord;
  /** 返事の出た文字の分だけ持つ。 */
  marks: readonly KotobaAteMark[];
  entering: boolean;
  renderKanaOverlay: (kanaIndex: number) => ReactNode;
};

export function PreviousWord({
  name,
  word,
  marks,
  entering,
  renderKanaOverlay,
}: PreviousWordProps) {
  return (
    <div
      className={cn(
        "grid h-(--note-height) grid-cols-[repeat(4,var(--cell))] text-[length:calc(var(--note-height)*0.72)] leading-none transition-[height,font-size] duration-(--kana-change) ease-standard motion-reduce:transition-none",
        entering && "starting:h-0",
      )}
    >
      {kotobaAteSlotIndexes.map((index) => {
        const kana = word[index] ?? "";
        const mark = marks[index];
        const appearance =
          mark === undefined ? null : kotobaAteWordMarkAppearances[mark];
        return (
          <span
            key={index}
            role="img"
            aria-label={`${name} ${index + 1}文字目 ${describeKotobaAteKana(kana, mark)}`}
            className="relative grid place-items-center"
          >
            <span
              className={cn(
                "grid place-items-center",
                kanaFadeClassName,
                appearance === null ? "opacity-0" : appearance.kana,
                appearance?.ring,
              )}
            >
              <KotobaAteKanaText kana={kana} />
            </span>
            {renderKanaOverlay(index)}
          </span>
        );
      })}
    </div>
  );
}
