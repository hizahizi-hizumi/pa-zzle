import type { CSSProperties } from "react";

import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import type { TakuzuLine } from "@/games/takuzu/puzzle/board";
import {
  lineViolationMarkClassName,
  lineViolationMarkPlacementClassNames,
} from "@/games/takuzu/ui/board/violation-mark-style";
import { violationMarkTimingClassName } from "@/games/takuzu/ui/board/violation-mark-timing";
import { cn } from "@/lib/utils";

type TakuzuLineViolationMarkProps = {
  size: number;
  line: TakuzuLine;
  violated: boolean;
  /** チュートリアルの覆いの下でも、違反の印を元の明るさで見せるか。 */
  spotlit: boolean;
};

type LineEdge = "start" | "end";

const lineEdges = ["start", "end"] as const satisfies readonly LineEdge[];

/** 盤面の縁の余白のうち、その行・列の端にあたる所。 */
function getEdgePaddingArea(
  size: number,
  { axis, index }: TakuzuLine,
  edge: LineEdge,
): CSSProperties {
  // 絶対配置のグリッドの子は、終わりの線を省くとグリッドの端まで広がるため、1本分の範囲を明示する。
  const lineTrack = `${index + 2} / span 1`;
  const edgeTrack = `${edge === "start" ? 1 : size + 2} / span 1`;
  return axis === "row"
    ? { gridRow: lineTrack, gridColumn: edgeTrack }
    : { gridRow: edgeTrack, gridColumn: lineTrack };
}

export function TakuzuLineViolationMark({
  size,
  line,
  violated,
  spotlit,
}: TakuzuLineViolationMarkProps) {
  return lineEdges.map(function renderEdgeMark(edge) {
    return (
      <span
        key={edge}
        aria-hidden="true"
        data-violated={violated || undefined}
        className="group pointer-events-none absolute inset-0"
        style={getEdgePaddingArea(size, line, edge)}
      >
        <TutorialSpotlight active={violated && spotlit} className="inset-0" />
        <span
          className={cn(
            "absolute",
            lineViolationMarkClassName,
            lineViolationMarkPlacementClassNames[line.axis][edge],
            violationMarkTimingClassName,
          )}
        />
      </span>
    );
  });
}
