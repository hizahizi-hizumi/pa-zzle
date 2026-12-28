import type { ReactNode } from "react";

type HowToPlayCaptionFactsProps = {
  /** 左から並べる順に渡す。 */
  facts: readonly ReactNode[];
};

/** 例の下に、プレイ画面の見出しに出る数などを、見出しと同じ順で1行に並べる。 */
export function HowToPlayCaptionFacts({ facts }: HowToPlayCaptionFactsProps) {
  return (
    <span className="flex gap-4 whitespace-nowrap tabular-nums">
      {facts.map((fact, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: 並べる事実は、並び順そのものが識別になる
        <span key={index}>{fact}</span>
      ))}
    </span>
  );
}
