import type { ReflectionOutcome } from "@/games/reflection/puzzle/laser";
import { cn } from "@/lib/utils";

type ReflectionOutcomeMarkSize = "clue" | "legend";

type ReflectionOutcomeMarkProps = {
  outcome: ReflectionOutcome;
  size: ReflectionOutcomeMarkSize;
};

const sizeClassNames = {
  clue: "size-[min(max(calc(var(--reflection-unit)*0.26),0.4375rem),calc(var(--reflection-unit)*0.3),1rem)]",
  legend: "size-3.5",
} as const satisfies Record<ReflectionOutcomeMarkSize, string>;

export function ReflectionOutcomeMark({
  outcome,
  size,
}: ReflectionOutcomeMarkProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 12 12"
      className={cn("shrink-0", sizeClassNames[size])}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {renderReflectionOutcomeShape(outcome)}
    </svg>
  );
}

function renderReflectionOutcomeShape(outcome: ReflectionOutcome) {
  switch (outcome) {
    case "exit":
      return (
        <>
          <line x1="2.5" y1="9.5" x2="9.5" y2="2.5" />
          <polyline points="4.5,2.5 9.5,2.5 9.5,7.5" />
        </>
      );
    case "reflect":
      return (
        <>
          <path d="M9 10.5V5.5a3 3 0 0 0-6 0v4.5" />
          <polyline points="1,8 3,10.5 5,8" />
        </>
      );
    case "absorb":
      return <circle cx="6" cy="6" r="3.6" fill="currentColor" stroke="none" />;
  }
}
