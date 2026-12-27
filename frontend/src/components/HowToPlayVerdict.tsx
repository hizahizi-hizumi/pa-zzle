import type { ReactNode } from "react";

import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayVerdictLine } from "@/components/HowToPlayVerdictLine";
import { HowToPlayVerdictMark } from "@/components/HowToPlayVerdictMark";
import { cn } from "@/lib/utils";

type HowToPlayVerdictState = "allowed" | "disallowed" | "incomplete";

export type HowToPlayVerdictLabels = { allowed: string; disallowed: string };

type HowToPlayVerdictProps = {
  verdict: HowToPlayVerdictState;
  /** 判定の前提（答えなど）を、判定の上に添える。 */
  lead?: string;
  labels: HowToPlayVerdictLabels;
  // 例が教えるルールとは別のルールに当たった理由。
  reason?: string;
  ruleReason?: string;
  aside?: ReactNode;
};

const verdictStates = ["allowed", "disallowed", "incomplete"] as const;

const incompleteLabel = "途中";

export function HowToPlayVerdict({
  verdict,
  lead,
  labels,
  reason,
  ruleReason,
  aside,
}: HowToPlayVerdictProps) {
  // DESIGN.md「操作への反応」：ゲームの不成立をアプリのエラーの色で示さない。
  const toneClassNames = {
    allowed: "text-foreground",
    disallowed: "text-foreground",
    incomplete: "text-muted-foreground",
  } as const satisfies Record<HowToPlayVerdictState, string>;
  const words = { ...labels, incomplete: incompleteLabel };
  const below =
    reason !== undefined
      ? { text: reason, className: "text-foreground" }
      : ruleReason !== undefined
        ? { text: ruleReason, className: toneClassNames[verdict] }
        : null;
  const line = (
    <HowToPlayCaptionLayers
      layers={verdictStates.map((shown) => ({
        id: shown,
        shown: shown === verdict,
        content: (
          <span className={cn("flex", toneClassNames[shown])}>
            <HowToPlayVerdictLine
              mark={
                shown === "incomplete" ? undefined : (
                  <HowToPlayVerdictMark verdict={shown} />
                )
              }
            >
              {words[shown]}
            </HowToPlayVerdictLine>
          </span>
        ),
      }))}
    />
  );
  const judgement = (
    <span data-how-to-play-verdict className="flex flex-col items-center">
      {aside === undefined ? (
        line
      ) : (
        // 同じ幅の左右の列の真ん中に判定を置き、判定を盤面の中央に保ったまま右の列に添える物を置く。
        <span className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <span aria-hidden="true" />
          {line}
          <span data-how-to-play-verdict-aside className="flex justify-start">
            {aside}
          </span>
        </span>
      )}
      {below === null ? null : (
        <span
          data-how-to-play-verdict-reason
          // 理由の幅を例の幅に含めながら、判定や周りの位置は動かさない。
          className={cn("h-0 whitespace-nowrap", below.className)}
        >
          <span className="sr-only">・</span>
          {below.text}
        </span>
      )}
    </span>
  );
  return lead === undefined ? (
    judgement
  ) : (
    <span className="flex flex-col items-center gap-2">
      <span>{lead}</span>
      {judgement}
    </span>
  );
}
