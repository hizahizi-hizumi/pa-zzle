import type { ReactNode } from "react";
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
        "grid h-(--note-height) shrink-0 grid-cols-[repeat(var(--word-length),var(--cell))] text-[length:min(calc(var(--max-note-height)*0.643),calc(var(--note-height)*0.7))] leading-none transition-[height,font-size] duration-(--kana-change) ease-standard motion-reduce:transition-none",
        entering && "starting:h-0",
      )}
    >
      {Array.from(word, (kana, index) => {
        const mark = marks[index];
        const appearance =
          mark === undefined ? null : kotobaAteWordMarkAppearances[mark];
        return (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: 場所そのものを指す。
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
