import type { ReactNode } from "react";

import { HowToPlayPhrases } from "@/components/HowToPlayPhrases";

type HowToPlayScoreRowProps = {
  measure: string;
  deduction?: string;
  text?: string;
  figure?: ReactNode;
};

/**
 * 採点の項目1つ。名前と点への効き方を太字の本文で1行に並べ、名前を見出しのように拾えるようにする。
 * 何を数えるかの文は、項目の見出しの下の一文と同じ普通の太さの本文にし、数え方を見出しの一文より小さく組まない。
 * 文の終わりの短い文節は `HowToPlayPhrases` がまとめるかを決めるので、書体の組み方（`text-wrap: pretty`）で行を詰め直さない。
 */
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
        <p className="mt-1 text-wrap text-body">
          <HowToPlayPhrases text={text} avoidShortLastLine />
        </p>
      ) : null}
      {figure ? <div className="mt-3">{figure}</div> : null}
    </li>
  );
}
