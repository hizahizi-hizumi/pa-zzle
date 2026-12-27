import type { CSSProperties } from "react";
import type { KotobaAteWord } from "@/games/kotoba-ate/puzzle/word";
import { markClearPart } from "@/games/kotoba-ate/ui/board/clear/clear-parts";
import { KotobaAteKanaText } from "@/games/kotoba-ate/ui/board/KotobaAteBoard/KotobaAteKanaText";
import { knownKanaFontClassName } from "@/games/kotoba-ate/ui/kana-font";
import { cn } from "@/lib/utils";

type ClearedWordProps = {
  word: KotobaAteWord;
  spelling: string;
};

/** 当てた言葉が、ひらがなからふだん書く形に替わる所。 */
export function ClearedWord({ word, spelling }: ClearedWordProps) {
  return (
    <div
      className={cn(
        knownKanaFontClassName,
        "relative h-(--word-height) w-[calc(var(--cell)*var(--word-length))] shrink-0 text-play-given leading-none",
      )}
    >
      <span
        aria-hidden="true"
        {...markClearPart("kana")}
        className="absolute inset-0 grid grid-cols-[repeat(var(--word-length),var(--cell))] text-[length:calc(var(--cell)*0.9)] opacity-0"
      >
        {Array.from(word, (kana, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: 場所そのものを指す。
          <span key={index} className="grid place-items-center">
            <KotobaAteKanaText kana={kana} />
          </span>
        ))}
      </span>
      <span
        role="status"
        className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-[calc(var(--cleared-size)*0.08)] whitespace-nowrap"
        style={{ "--spelling-length": spelling.length } as CSSProperties}
      >
        {/* ふだんもひらがなで書く言葉には、同じ読みを重ねない。 */}
        {spelling === word ? null : (
          <span
            {...markClearPart("reading")}
            className="-mr-[0.4em] font-semibold font-ui text-[length:calc(var(--cleared-size)*0.3)] tracking-[0.4em]"
          >
            {word}
          </span>
        )}
        <span
          {...markClearPart("spelling")}
          className="text-[length:min(calc(var(--cleared-size)*1.1),calc(100cqw/var(--spelling-length)))]"
        >
          {spelling}
        </span>
      </span>
    </div>
  );
}
