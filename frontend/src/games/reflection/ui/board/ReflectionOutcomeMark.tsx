import type { ReflectionOutcome } from "@/games/reflection/puzzle/laser";

type ReflectionOutcomeMarkProps = {
  outcome: ReflectionOutcome;
};

export function ReflectionOutcomeMark({ outcome }: ReflectionOutcomeMarkProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="-50 -50 100 100"
      className="size-full shrink-0 overflow-visible"
      fill="none"
      stroke="currentColor"
      strokeWidth="17"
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
      return <path d="M-40 40L40-40M-12.5-40H40V12.5" />;
    case "reflect":
      return (
        <path d="M32.5 45V-10a31 31 0 0 0-62 0V42.5M-57.5 17.5l28 27.5 28-27.5" />
      );
    case "absorb":
      return <circle r="36" fill="currentColor" stroke="none" />;
  }
}
