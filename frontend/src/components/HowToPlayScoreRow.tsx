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
