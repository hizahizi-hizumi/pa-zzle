import type { ReactNode } from "react";
import type { KotobaAteMarkedWord } from "@/games/kotoba-ate/puzzle/rules";
import {
  clearedSurroundingsClassName,
  markClearPart,
} from "@/games/kotoba-ate/ui/board/clear/clear-parts";
import { PreviousWord } from "@/games/kotoba-ate/ui/board/KotobaAteBoard/PreviousWords/PreviousWord";
import { cn } from "@/lib/utils";

type PreviousWordsProps = {
  markedWords: readonly KotobaAteMarkedWord[];
  cleared: boolean;
  renderKanaOverlay?: (rowIndex: number, kanaIndex: number) => ReactNode;
};

export function PreviousWords({
  markedWords,
  cleared,
  renderKanaOverlay,
}: PreviousWordsProps) {
  return (
    <div
      {...markClearPart("surroundings")}
      inert={cleared}
      className={cn(
        "mb-[calc(var(--unit)*6)] flex h-(--notes-height) shrink-0 flex-col justify-end",
        cleared && clearedSurroundingsClassName,
      )}
    >
      {markedWords.map(({ word, marks }, rowIndex) => (
        <PreviousWord
          key={word}
          name={`${rowIndex + 1}回目`}
          word={word}
          marks={marks}
          renderKanaOverlay={(kanaIndex) =>
            renderKanaOverlay?.(rowIndex, kanaIndex)
          }
        />
      ))}
    </div>
  );
}
