import { useState } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import type { TentsPlacement } from "@/games/tents/puzzle/board";
import type { TentsCellView } from "@/games/tents/session/session";
import { violationMarkTimingClassName } from "@/games/tents/ui/board/state-mark-timing";
import { NoTentMark } from "@/games/tents/ui/board/TentsBoard/TentsCell/TentsCellFace/NoTentMark";
import { TentIcon } from "@/games/tents/ui/board/TentsBoard/TentsCell/TentsCellFace/TentIcon";
import { TreeIcon } from "@/games/tents/ui/board/TentsBoard/TentsCell/TentsCellFace/TreeIcon";
import { cn } from "@/lib/utils";

type TentsCellFaceProps = {
  view: TentsCellView;
  clearDelayMs?: number;
  completed: boolean;
};

/** 直前にテントだったマスかどうかを覚える。外したテントを、たたむ動きの間だけ見せるのに使う。 */
function useTentRemoved(placement: TentsPlacement): boolean {
  const [shown, setShown] = useState({ placement, tentRemoved: false });
  if (shown.placement !== placement) {
    const next = { placement, tentRemoved: shown.placement === "tent" };
    setShown(next);
    return next.tentRemoved;
  }
  return shown.tentRemoved;
}

/** 赤は、囲む要素の `group` と `data-violated` で出す。 */
export function TentsCellFace({
  view,
  clearDelayMs,
  completed,
}: TentsCellFaceProps) {
  const { square, placement } = view;
  const tentRemoved = useTentRemoved(placement);
  return (
    <>
      {tentRemoved && (
        <span
          data-folded=""
          className="pointer-events-none absolute inset-0 origin-[50%_87.5%] opacity-0"
        >
          <TentIcon tone="normal" />
        </span>
      )}
      {placement === "grass" && !completed && (
        <span data-marked="" className="pointer-events-none absolute inset-0">
          <NoTentMark />
        </span>
      )}
      {square === "tree" && (
        <span
          data-clear-delay={clearDelayMs}
          className="pointer-events-none absolute inset-0"
        >
          <TreeIcon tone="normal" />
          <span
            className={cn("absolute inset-0", violationMarkTimingClassName)}
          >
            {/* 並んで赤くなったマスの間に、区切りの線を残す。 */}
            <span
              className={cn(
                "absolute inset-[calc(var(--border-width-play-rule)/2)]",
                playPartStyles.wrongFace,
              )}
            />
            <span className="absolute inset-0">
              <TreeIcon tone="violated" />
            </span>
          </span>
        </span>
      )}
      {placement === "tent" && (
        <span
          data-pitched=""
          data-clear-delay={clearDelayMs}
          className="pointer-events-none absolute inset-0"
        >
          <TentIcon tone="normal" />
          <span
            className={cn("absolute inset-0", violationMarkTimingClassName)}
          >
            {/* 並んで赤くなったマスの間に、区切りの線を残す。 */}
            <span
              className={cn(
                "absolute inset-[calc(var(--border-width-play-rule)/2)]",
                playPartStyles.wrongFace,
              )}
            />
            <span className="absolute inset-0">
              <TentIcon tone="violated" />
            </span>
          </span>
        </span>
      )}
    </>
  );
}
