import type { TapHandlers } from "@/components/touch-tap";
import type { SkyscrapersSide } from "@/games/skyscrapers/puzzle/board";
import type { SkyscrapersClueView } from "@/games/skyscrapers/session/city-view";
import { getSkyscrapersClueAccessibleName } from "@/games/skyscrapers/ui/board/accessible-names";
import { cn } from "@/lib/utils";

type ClueSignProps = {
  clue: SkyscrapersClueView;
  tapHandlers: TapHandlers;
};

/** 帯より外側の余白も、押せる範囲にする。 */
const outerTapAreaClassNames = {
  left: "before:-left-2 before:inset-y-0 before:right-0",
  right: "before:-right-2 before:inset-y-0 before:left-0",
  top: "before:-top-2 before:inset-x-0 before:bottom-0",
  bottom: "before:-bottom-2 before:inset-x-0 before:top-0",
} as const satisfies Record<SkyscrapersSide, string>;

function getSignClassName({ state, viewed }: SkyscrapersClueView): string {
  if (viewed) {
    return "bg-(--city-viewed-sign) text-(--city-sign-ink)";
  }
  if (state === "unmatched") {
    return "bg-(--city-unmatched-sign) text-(--city-unmatched-ink)";
  }
  return cn(
    "bg-(--city-sign) text-(--city-sign-ink)",
    state === "matched" && "opacity-35",
  );
}

export function ClueSign({ clue, tapHandlers }: ClueSignProps) {
  return (
    <button
      type="button"
      aria-label={getSkyscrapersClueAccessibleName(clue)}
      aria-pressed={clue.viewed}
      className={cn(
        "relative flex size-full items-center justify-center outline-none before:absolute before:content-[''] focus-visible:outline-2 focus-visible:outline-ring",
        outerTapAreaClassNames[clue.viewpoint.side],
      )}
      {...tapHandlers}
    >
      <span
        className={cn(
          "relative flex size-6 items-center justify-center rounded-full font-bold text-base tabular-nums leading-none",
          getSignClassName(clue),
        )}
      >
        {clue.clue}
      </span>
    </button>
  );
}
