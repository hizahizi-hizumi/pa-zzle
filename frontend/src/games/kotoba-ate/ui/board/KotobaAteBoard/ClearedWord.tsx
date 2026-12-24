import type { CSSProperties } from "react";
import { kotobaAteSlotIndexes } from "@/games/kotoba-ate/puzzle/draft";
import type { KotobaAteWord } from "@/games/kotoba-ate/puzzle/word";
import { markClearPart } from "@/games/kotoba-ate/ui/board/clear/clear-parts";
import { KotobaAteKanaText } from "@/games/kotoba-ate/ui/board/KotobaAteBoard/KotobaAteKanaText";

type ClearedWordProps = {
  word: KotobaAteWord;
  spelling: string;
};

/** 当てた言葉が、ひらがなからふだん書く形に替わる所。 */
export function ClearedWord({ word, spelling }: ClearedWordProps) {
  return (
    <div className="relative h-(--word-height) w-[calc(var(--cell)*4)] shrink-0 font-extrabold text-(--kotoba-known) leading-none">
      <span
        aria-hidden="true"
        {...markClearPart("kana")}
        className="absolute inset-0 grid grid-cols-4 text-[length:calc(var(--cell)*0.86)] opacity-0"
      >
        {kotobaAteSlotIndexes.map((index) => (
          <span key={index} className="grid place-items-center">
            <KotobaAteKanaText kana={word[index] ?? ""} />
          </span>
        ))}
      </span>
      <span
        role="status"
        className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-[calc(var(--cell)*0.08)] whitespace-nowrap"
        style={{ "--spelling-length": spelling.length } as CSSProperties}
      >
        {/* ふだんもひらがなで書く言葉には、同じ読みを重ねない。 */}
        {spelling === word ? null : (
          <span
            {...markClearPart("reading")}
            className="-mr-[0.4em] font-semibold text-[length:calc(var(--cell)*0.3)] tracking-[0.4em]"
          >
            {word}
          </span>
        )}
        <span
          {...markClearPart("spelling")}
          className="text-[length:min(calc(var(--cell)*1.1),calc(var(--cell)*4/var(--spelling-length)))]"
        >
          {spelling}
        </span>
      </span>
    </div>
  );
}
