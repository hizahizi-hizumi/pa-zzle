import type { ReactNode } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import { RuleSwap } from "@/components/RuleSwap";
import type { TentsPlacement } from "@/games/tents/puzzle/board";
import type { TentsCellView } from "@/games/tents/session/session";
import { violationMarkTimingClassName } from "@/games/tents/ui/board/state-mark-timing";
import { NoTentMark } from "@/games/tents/ui/board/TentsBoard/TentsCell/TentsCellFace/NoTentMark";
import { TentIcon } from "@/games/tents/ui/board/TentsBoard/TentsCell/TentsCellFace/TentIcon";
import { TreeIcon } from "@/games/tents/ui/board/TentsBoard/TentsCell/TentsCellFace/TreeIcon";
import { cn } from "@/lib/utils";

type TentsCellFaceProps = {
  view: TentsCellView;
  completed: boolean;
};

type StandingProps = {
  /** 間違いの色の絵。 */
  violatedIcon: ReactNode;
  children: ReactNode;
};

/** 木かテント。赤は、囲む要素の `group` と `data-violated` で出す。 */
function Standing({ violatedIcon, children }: StandingProps) {
  return (
    <>
      {children}
      <span className={cn("absolute inset-0", violationMarkTimingClassName)}>
        {/* 並んで赤くなったマスの間に、区切りの線を残す。 */}
        <span
          className={cn(
            "absolute inset-[calc(var(--border-width-play-rule)/2)]",
            playPartStyles.wrongFace,
          )}
        />
        <span className="absolute inset-0">{violatedIcon}</span>
      </span>
    </>
  );
}

function renderPlacement(placement: TentsPlacement): ReactNode {
  switch (placement) {
    case "tent":
      return (
        <Standing violatedIcon={<TentIcon tone="violated" />}>
          <TentIcon tone="normal" />
        </Standing>
      );
    case "grass":
      return <NoTentMark />;
    case null:
      return null;
  }
}

export function TentsCellFace({ view, completed }: TentsCellFaceProps) {
  const { square, placement } = view;
  if (square === "tree") {
    return (
      <span className="pointer-events-none absolute inset-0">
        <Standing violatedIcon={<TreeIcon tone="violated" />}>
          <TreeIcon tone="normal" />
        </Standing>
      </span>
    );
  }
  const shown = completed && placement === "grass" ? null : placement;
  return (
    <RuleSwap
      swapKey={shown ?? "open"}
      value={shown}
      className="pointer-events-none"
    >
      {renderPlacement}
    </RuleSwap>
  );
}
