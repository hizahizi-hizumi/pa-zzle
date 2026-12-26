import { useState } from "react";

import type { TentsPlacement } from "@/games/tents/puzzle/board";
import type { TentsCellView } from "@/games/tents/session/session";
import { violationMarkTimingClassName } from "@/games/tents/ui/board/state-mark-timing";
import { GrassIcon } from "@/games/tents/ui/board/TentsBoard/TentsCell/TentsCellFace/GrassIcon";
import { TentIcon } from "@/games/tents/ui/board/TentsBoard/TentsCell/TentsCellFace/TentIcon";
import { TreeIcon } from "@/games/tents/ui/board/TentsBoard/TentsCell/TentsCellFace/TreeIcon";
import { cn } from "@/lib/utils";

type TentsCellFaceProps = {
  view: TentsCellView;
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
export function TentsCellFace({ view }: TentsCellFaceProps) {
  const { square, placement } = view;
  const tentRemoved = useTentRemoved(placement);
  return (
    <>
      {placement === "grass" && (
        // 野原が広がる間も、マスの区切りの線を隠さない。
        <span className="pointer-events-none absolute inset-[0.5px] overflow-hidden">
          <span data-meadow="" className="absolute inset-0" />
        </span>
      )}
      {tentRemoved && (
        <span
          data-folded=""
          className="pointer-events-none absolute inset-0 origin-[50%_87.5%] opacity-0"
        >
          <TentIcon tone="normal" />
        </span>
      )}
      {placement === "grass" && (
        <span
          data-grown=""
          className="pointer-events-none absolute inset-0 origin-[50%_65%]"
        >
          <GrassIcon />
        </span>
      )}
      {square === "tree" && (
        <span className="pointer-events-none absolute inset-0">
          <TreeIcon tone="normal" />
          <span
            className={cn("absolute inset-0", violationMarkTimingClassName)}
          >
            <TreeIcon tone="violated" />
          </span>
        </span>
      )}
      {placement === "tent" && (
        <span data-pitched="" className="pointer-events-none absolute inset-0">
          <TentIcon tone="normal" />
          <span
            className={cn("absolute inset-0", violationMarkTimingClassName)}
          >
            <TentIcon tone="violated" />
          </span>
        </span>
      )}
    </>
  );
}
