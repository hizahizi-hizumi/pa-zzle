import type { ReactNode } from "react";
import type { TapHandlers } from "@/components/touch-tap";
import type { SkyscrapersSide } from "@/games/skyscrapers/puzzle/board";
import type { SkyscrapersClueView } from "@/games/skyscrapers/session/city-view";
import { getSkyscrapersClueAccessibleName } from "@/games/skyscrapers/ui/board/accessible-names";
import { ClueSign } from "@/games/skyscrapers/ui/board/ClueSign";
import { cn } from "@/lib/utils";

type ClueButtonProps = {
  clue: SkyscrapersClueView;
  tapHandlers: TapHandlers;
  overlay?: ReactNode;
};

/** 帯より外側の余白も、押せる範囲にする。 */
const outerTapAreaClassNames = {
  left: "before:-left-2 before:inset-y-0 before:right-0",
  right: "before:-right-2 before:inset-y-0 before:left-0",
  top: "before:-top-2 before:inset-x-0 before:bottom-0",
  bottom: "before:-bottom-2 before:inset-x-0 before:top-0",
} as const satisfies Record<SkyscrapersSide, string>;

export function ClueButton({ clue, tapHandlers, overlay }: ClueButtonProps) {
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
      <ClueSign
        side={clue.viewpoint.side}
        clue={clue.clue}
        state={clue.state}
        viewed={clue.viewed}
      />
      {overlay}
    </button>
  );
}
