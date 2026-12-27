import type { CSSProperties } from "react";

import {
  HowToPlayVerdictMark,
  type HowToPlayVerdictMarkKind,
} from "@/components/HowToPlayVerdictMark";

type CornerVerdictMarkProps = {
  verdict: HowToPlayVerdictMarkKind;
  style: CSSProperties;
};

export function CornerVerdictMark({ verdict, style }: CornerVerdictMarkProps) {
  return (
    <span className="absolute" style={style}>
      <HowToPlayVerdictMark verdict={verdict} placement="board-tag" />
    </span>
  );
}
