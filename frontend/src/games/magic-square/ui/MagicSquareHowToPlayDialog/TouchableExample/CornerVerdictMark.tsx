import type { CSSProperties } from "react";

import {
  HowToPlayVerdictMark,
  type HowToPlayVerdictMarkKind,
} from "@/components/HowToPlayVerdictMark";

type CornerVerdictMarkProps = {
  verdict: HowToPlayVerdictMarkKind;
  /** 印を置く位置と大きさ。マスや数の札の箱を基準に置く。 */
  style: CSSProperties;
};

/** マスや数の札に添える ✓ / ✕ の印。 */
export function CornerVerdictMark({ verdict, style }: CornerVerdictMarkProps) {
  return (
    <span className="absolute" style={style}>
      <HowToPlayVerdictMark verdict={verdict} placement="board-tag" />
    </span>
  );
}
