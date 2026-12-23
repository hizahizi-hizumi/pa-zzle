import type { SkyscrapersClueState } from "@/games/skyscrapers/puzzle/rules";
import { cn } from "@/lib/utils";

type ClueSignProps = {
  clue: number;
  state: SkyscrapersClueState;
  viewed: boolean;
};

function getSignClassName(
  state: SkyscrapersClueState,
  viewed: boolean,
): string {
  switch (state) {
    case "unmatched":
      return cn(
        "bg-(--city-unmatched-sign) text-(--city-unmatched-ink)",
        viewed && "ring-3 ring-(--city-viewed-sign)",
      );
    case "matched":
      return viewed
        ? "bg-(--city-viewed-sign) text-(--city-matched-ink)"
        : "bg-(--city-sign) text-(--city-sign-ink) opacity-35";
    case "open":
      return cn(
        "text-(--city-sign-ink)",
        viewed ? "bg-(--city-viewed-sign)" : "bg-(--city-sign)",
      );
  }
}

/** 見ているかと、合ったか合わないかは、両方が同時に読めるよう別の所の色で示す。 */
export function ClueSign({ clue, state, viewed }: ClueSignProps) {
  return (
    <span
      className={cn(
        "relative flex size-6 items-center justify-center rounded-full font-bold text-base tabular-nums leading-none",
        getSignClassName(state, viewed),
      )}
    >
      {clue}
    </span>
  );
}
