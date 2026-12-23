import { useState } from "react";

import type { TentsPlacement } from "@/games/tents/puzzle/board";
import type { TentsCellView } from "@/games/tents/session/session";
import type { TentsLand, TentsLandKind } from "@/games/tents/ui/board/land";
import { violationMarkTimingClassName } from "@/games/tents/ui/board/state-mark-timing";
import { GrassIcon } from "@/games/tents/ui/board/TentsBoard/TentsCell/TentsCellFace/GrassIcon";
import { TentIcon } from "@/games/tents/ui/board/TentsBoard/TentsCell/TentsCellFace/TentIcon";
import { TreeIcon } from "@/games/tents/ui/board/TentsBoard/TentsCell/TentsCellFace/TreeIcon";
import { cn } from "@/lib/utils";

type TentsCellFaceProps = {
  view: TentsCellView;
  land: TentsLand;
};

const landClassNames = {
  meadow: {
    surface: "bg-(--camp-meadow)",
    surroundings: "bg-(--camp-soil)",
    line: "border-(--camp-meadow-line)",
  },
  soil: {
    surface: "bg-(--camp-soil)",
    surroundings: "bg-(--camp-meadow)",
    line: "border-(--camp-soil-line)",
  },
} as const satisfies Record<
  TentsLandKind,
  { surface: string; surroundings: string; line: string }
>;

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
export function TentsCellFace({ view, land }: TentsCellFaceProps) {
  const { square, placement } = view;
  const { topLeft, topRight, bottomRight, bottomLeft } = land.roundedCorners;
  const { surface, surroundings, line } = landClassNames[land.kind];
  const tentRemoved = useTentRemoved(placement);
  return (
    <>
      <span
        aria-hidden="true"
        className={cn("pointer-events-none absolute inset-0", surroundings)}
      />
      <span
        aria-hidden="true"
        data-land={land.kind}
        className={cn(
          "pointer-events-none absolute inset-0",
          surface,
          topLeft && "rounded-tl-[32%]",
          topRight && "rounded-tr-[32%]",
          bottomRight && "rounded-br-[32%]",
          bottomLeft && "rounded-bl-[32%]",
        )}
      />
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 border-r border-b",
          line,
        )}
      />
      {tentRemoved && (
        <span
          data-folded=""
          className="pointer-events-none absolute inset-[4%] origin-[50%_86%] opacity-0"
        >
          <TentIcon tone="normal" />
        </span>
      )}
      {placement === "grass" && (
        <span
          data-grown=""
          className="pointer-events-none absolute inset-0 origin-[50%_70%]"
        >
          <GrassIcon />
        </span>
      )}
      {square === "tree" && (
        <span className="pointer-events-none absolute inset-[4%]">
          <TreeIcon tone="normal" />
          <span
            className={cn("absolute inset-0", violationMarkTimingClassName)}
          >
            <TreeIcon tone="violated" />
          </span>
        </span>
      )}
      {placement === "tent" && (
        <span
          data-pitched=""
          className="pointer-events-none absolute inset-[4%]"
        >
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
