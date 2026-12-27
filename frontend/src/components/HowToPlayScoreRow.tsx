import type { ReactNode } from "react";

import { HowToPlayPhrases } from "@/components/HowToPlayPhrases";

type HowToPlayScoreRowProps = {
  measure: string;
  deduction?: string;
  text?: string;
  figure?: ReactNode;
};

export function HowToPlayScoreRow({
  measure,
  deduction,
  text,
  figure,
}: HowToPlayScoreRowProps) {
  return (
    <li>
      <p className="flex items-baseline justify-between gap-x-4 font-semibold text-body">
        <span>
          <HowToPlayPhrases text={measure} />
        </span>
        {deduction ? (
          // 読み上げで、名前と点を続けて読ませないための空白。
          <>
            {" "}
            <span className="whitespace-nowrap tabular-nums">{deduction}</span>
          </>
        ) : null}
      </p>
      {text ? (
        // 短い最終行を HowToPlayPhrases が計測するので、書体に行を詰め直させない。
        <p className="mt-1 text-wrap text-body">
          <HowToPlayPhrases text={text} avoidShortLastLine />
        </p>
      ) : null}
      {figure ? <div className="mt-3">{figure}</div> : null}
    </li>
  );
}
