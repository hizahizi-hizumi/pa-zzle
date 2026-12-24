import type { ReactNode } from "react";
import type { TapHandlers } from "@/components/touch-tap";
import type { SkyscrapersSide } from "@/games/skyscrapers/puzzle/board";
import type { SkyscrapersClueView } from "@/games/skyscrapers/session/city-view";
import { getSkyscrapersClueAccessibleName } from "@/games/skyscrapers/ui/board/accessible-names";
import { ClueSign } from "@/games/skyscrapers/ui/board/SkyscrapersBoard/ClueButton/ClueSign";
import { cn } from "@/lib/utils";

type ClueButtonProps = {
  clue: SkyscrapersClueView;
  tapHandlers: TapHandlers;
  overlay?: ReactNode;
};

/**
 * 帯より外側の余白も、押せる範囲にする。
 * 離した所をボタンの矩形で確かめるので（`touch-tap.ts`）、擬似要素ではなくボタンそのものを広げる。
 */
const outerTapAreaClassNames = {
  left: "inset-y-0 right-0 -left-2 pl-2",
  right: "inset-y-0 -right-2 left-0 pr-2",
  top: "inset-x-0 -top-2 bottom-0 pt-2",
  bottom: "inset-x-0 top-0 -bottom-2 pb-2",
} as const satisfies Record<SkyscrapersSide, string>;

/** 帯より大きい札は、街を隠さないよう外側へはみ出させる。 */
const signPlaceClassNames = {
  left: "items-center justify-end",
  right: "items-center justify-start",
  top: "items-end justify-center",
  bottom: "items-start justify-center",
} as const satisfies Record<SkyscrapersSide, string>;

export function ClueButton({ clue, tapHandlers, overlay }: ClueButtonProps) {
  return (
    <button
      type="button"
      aria-label={getSkyscrapersClueAccessibleName(clue)}
      aria-pressed={clue.viewed}
      className={cn(
        "group absolute outline-none",
        outerTapAreaClassNames[clue.viewpoint.side],
      )}
      {...tapHandlers}
    >
      <span
        className={cn(
          "relative flex size-full",
          signPlaceClassNames[clue.viewpoint.side],
        )}
      >
        <span className="shrink-0 rounded-sm outline-offset-2 outline-ring group-focus-visible:outline-2 group-focus-visible:outline-solid">
          <ClueSign
            side={clue.viewpoint.side}
            clue={clue.clue}
            state={clue.state}
            viewed={clue.viewed}
          />
        </span>
        {overlay}
      </span>
    </button>
  );
}
