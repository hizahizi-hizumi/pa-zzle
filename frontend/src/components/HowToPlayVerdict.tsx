import type { ReactNode } from "react";

import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayVerdictLine } from "@/components/HowToPlayVerdictLine";
import { HowToPlayVerdictMark } from "@/components/HowToPlayVerdictMark";
import { cn } from "@/lib/utils";

type HowToPlayVerdictState = "allowed" | "disallowed" | "incomplete";

export type HowToPlayVerdictLabels = { allowed: string; disallowed: string };

type HowToPlayVerdictProps = {
  verdict: HowToPlayVerdictState;
  labels: HowToPlayVerdictLabels;
  reason?: string;
  ruleReason?: string;
  aside?: ReactNode;
};

const verdictStates = ["allowed", "disallowed", "incomplete"] as const;

const incompleteLabel = "途中";

export function HowToPlayVerdict({
  verdict,
  labels,
  reason,
  ruleReason,
  aside,
}: HowToPlayVerdictProps) {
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
  return (
    <span data-how-to-play-verdict className="flex flex-col items-center">
      {aside === undefined ? (
        line
      ) : (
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
          className={cn("h-0 whitespace-nowrap", below.className)}
        >
          <span className="sr-only">・</span>
          {below.text}
        </span>
      )}
    </span>
  );
}
