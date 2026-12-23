import type { CSSProperties } from "react";
import {
  KOTOBA_ATE_GUESS_LIMIT,
  type KotobaAteMarkedWord,
} from "@/games/kotoba-ate/puzzle/rules";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import { KotobaAteWordRow } from "@/games/kotoba-ate/ui/board/KotobaAteWordRow";
import { describeKotobaAteKana } from "@/games/kotoba-ate/ui/mark-names";
import { cn } from "@/lib/utils";

type KotobaAteBoardProps = {
  markedWords: readonly KotobaAteMarkedWord[];
  draft: string;
  pendingRomaji: string;
  acceptsInput: boolean;
  notice: string;
  cleared: boolean;
};

const rowCount = KOTOBA_ATE_GUESS_LIMIT + 1;

const boardStyle = {
  "--board-rows": rowCount,
  "--board-columns": KOTOBA_ATE_WORD_LENGTH,
} as CSSProperties;

const rowIndexes = Array.from({ length: rowCount }, (_, index) => index);

function getRowName(rowIndex: number): string {
  return rowIndex === 0 ? "最初の言葉" : `${rowIndex}回目`;
}

function describeLatestWord(
  markedWords: readonly KotobaAteMarkedWord[],
): string {
  const latest = markedWords.at(-1);
  if (latest === undefined || markedWords.length === 1) {
    return "";
  }
  return [
    getRowName(markedWords.length - 1),
    ...Array.from(latest.word, (kana, index) =>
      describeKotobaAteKana(kana, latest.marks[index]),
    ),
  ].join("。");
}

export function KotobaAteBoard({
  markedWords,
  draft,
  pendingRomaji,
  acceptsInput,
  notice,
  cleared,
}: KotobaAteBoardProps) {
  return (
    <div
      role="group"
      aria-label="盤面"
      style={boardStyle}
      className="flex w-fit flex-col gap-(--flap-gap) rounded-md bg-[#17191c] p-(--board-padding) [--board-padding:0.375rem] [--flap-gap:3px] [--flap-height:min(3.25rem,calc((100cqh-2*var(--board-padding)-var(--notice-height)-var(--board-rows)*var(--flap-gap))/var(--board-rows)),calc((100cqw-2*var(--board-padding)-2*var(--label-width)-(var(--board-columns)+1)*var(--flap-gap))/var(--board-columns)/1.2))] [--flap-width:calc(var(--flap-height)*1.2)] [--label-width:1.75rem] [--notice-height:1.5rem]"
    >
      {rowIndexes.map((rowIndex) => {
        const markedWord = markedWords[rowIndex];
        const isInputRow = acceptsInput && rowIndex === markedWords.length;
        return (
          <div key={rowIndex} className="flex items-center gap-(--flap-gap)">
            <span
              aria-hidden="true"
              className={cn(
                "w-(--label-width) text-center font-sans text-[0.6875rem] tabular-nums",
                isInputRow ? "text-[#f4f1e8]" : "text-[#868b92]",
              )}
            >
              {rowIndex === 0 ? "" : `${rowIndex}回`}
            </span>
            <KotobaAteWordRow
              name={getRowName(rowIndex)}
              word={markedWord?.word ?? (isInputRow ? draft : "")}
              marks={markedWord?.marks}
              pendingRomaji={isInputRow ? pendingRomaji : ""}
              acceptsInput={isInputRow}
              isAnswer={cleared && rowIndex === markedWords.length - 1}
            />
            <span className="w-(--label-width)" />
          </div>
        );
      })}
      <p
        role="status"
        className={cn(
          "flex h-(--notice-height) items-center justify-center whitespace-nowrap font-sans leading-none",
          cleared
            ? "font-bold text-[1.25rem] text-white"
            : "text-[#ffc069] text-[0.8125rem]",
        )}
      >
        {notice === "" ? (
          <span className="sr-only">{describeLatestWord(markedWords)}</span>
        ) : (
          notice
        )}
      </p>
    </div>
  );
}
