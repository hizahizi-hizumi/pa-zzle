import type { CSSProperties } from "react";

import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayMarkLegend } from "@/components/HowToPlayMarkLegend";
import type { HowToPlayVerdictLabels } from "@/components/HowToPlayVerdict";
import { HowToPlayVerdictMark } from "@/components/HowToPlayVerdictMark";
import { cn } from "@/lib/utils";

export type HowToPlayUnitAnswer =
  | { result: "allowed" }
  | { result: "disallowed"; reason: string | null }
  | { result: "done" };

export type HowToPlayUnitVerdictLabels = HowToPlayVerdictLabels & {
  done: string;
};

type HowToPlayUnitVerdictsProps = {
  answers: readonly (HowToPlayUnitAnswer | null)[];
  labels: HowToPlayUnitVerdictLabels;
  reasons: readonly string[];
  getUnitName: (position: number) => string;
  emphasis?: "even" | "marks";
};

export function HowToPlayUnitVerdicts({
  answers,
  labels,
  reasons,
  getUnitName,
  emphasis = "even",
}: HowToPlayUnitVerdictsProps) {
  const supportingClassName =
    emphasis === "marks" ? "text-meta text-muted-foreground" : undefined;
  const columns: CSSProperties = {
    width: `calc(var(--how-to-play-unit) * ${answers.length} + var(--how-to-play-unit-gap) * ${Math.max(0, answers.length - 1)})`,
    gridTemplateColumns: `repeat(${answers.length}, minmax(0, 1fr))`,
    columnGap: "var(--how-to-play-unit-gap)",
  };
  const shownMarks = {
    allowed: answers.some((answer) => answer?.result === "allowed"),
    disallowed: answers.some((answer) => answer?.result === "disallowed"),
  };
  const legendLabels = {
    allowed: labels.allowed,
    disallowed: labels.disallowed,
  };
  return (
    <span className="grid gap-y-1" style={columns}>
      {answers.map((answer, index) => {
        const position = index + 1;
        return (
          <span
            key={position}
            className="row-start-1 grid grid-rows-[1rem_1lh] justify-items-center gap-1"
          >
            {answer === null ? (
              <span />
            ) : (
              <span className="flex">
                <HowToPlayVerdictMark
                  verdict={
                    answer.result === "disallowed" ? "disallowed" : "allowed"
                  }
                />
                <span className="sr-only">
                  {`${getUnitName(position)}: ${labels[answer.result]}`}
                </span>
              </span>
            )}
            { }
            <span className="relative w-full">
              <span
                className={cn(
                  "absolute top-0 left-1/2 flex -translate-x-1/2 whitespace-nowrap",
                  supportingClassName,
                )}
              >
                <HowToPlayCaptionLayers
                  layers={[
                    ...reasons.map((reason) => ({
                      id: `reason-${reason}`,
                      shown:
                        answer?.result === "disallowed" &&
                        answer.reason === reason,
                      content: (
                        <>
                          <span className="sr-only">・</span>
                          {reason}
                        </>
                      ),
                    })),
                    {
                      id: "done",
                      shown: answer?.result === "done",
                      content: <span aria-hidden="true">{labels.done}</span>,
                    },
                  ]}
                />
              </span>
              { }
              {answer === null ? null : <span className="sr-only">。</span>}
            </span>
          </span>
        );
      })}
      { }
      { }
      <span
        aria-hidden="true"
        className="relative col-span-full row-start-2 h-lh"
      >
        <span
          className={cn(
            "absolute top-0 left-1/2 flex -translate-x-1/2 whitespace-nowrap",
            supportingClassName,
          )}
        >
          <HowToPlayMarkLegend labels={legendLabels} shownMarks={shownMarks} />
        </span>
      </span>
    </span>
  );
}
