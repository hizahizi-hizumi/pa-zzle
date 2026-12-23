import type { CSSProperties } from "react";
import { HowToPlayExample } from "@/components/HowToPlayExample";
import type { KotobaAteMarkedWord } from "@/games/kotoba-ate/puzzle/rules";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import { KotobaAteWordRow } from "@/games/kotoba-ate/ui/board/KotobaAteWordRow";

type WordFigureProps = {
  words: readonly KotobaAteMarkedWord[];
  size?: "rule" | "goal";
  caption?: string;
};

const flapWidths = { rule: "3rem", goal: "4rem" } as const;

function getFigureStyle(size: NonNullable<WordFigureProps["size"]>) {
  return {
    "--flap-gap": "3px",
    "--flap-width": `min(${flapWidths[size]}, calc((100cqw - 2rem) / ${KOTOBA_ATE_WORD_LENGTH}))`,
    "--flap-height": "calc(var(--flap-width) / 1.2)",
  } as CSSProperties;
}

export function WordFigure({ words, size = "rule", caption }: WordFigureProps) {
  return (
    <HowToPlayExample
      caption={caption}
      figure={
        <span
          style={getFigureStyle(size)}
          className="flex flex-col gap-(--flap-gap) rounded-md bg-[#17191c] p-1.5"
        >
          {words.map(({ word, marks }) => (
            <KotobaAteWordRow
              key={word}
              name={word}
              word={word}
              marks={marks}
            />
          ))}
        </span>
      }
    />
  );
}
