import type { ReactNode } from "react";
import { getBeadScale } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeFigure/bead-shape";
import type { NumberBead } from "@/games/number-snake/ui/board/NumberSnakeBoard/number-beads";
import { numberEmphasisTransitionClassName } from "@/games/number-snake/ui/board/number-emphasis";

type NumberSnakeBeadFrameProps = {
  bead: NumberBead;
  nearestToSelected: boolean;
  /** マスの中心を原点に、右を向いた姿で描く物。 */
  children?: ReactNode;
};

/** 丸と一緒に動き、大きくなる物を載せる枠。 */
export function NumberSnakeBeadFrame({
  bead,
  nearestToSelected,
  children,
}: NumberSnakeBeadFrameProps) {
  const { number, center, end } = bead;
  return (
    <g transform={`translate(${center.x} ${center.y})`}>
      <g
        data-bead={number}
        data-head={end?.kind === "head" || undefined}
        style={{ transformOrigin: "0 0" }}
      >
        <g
          // Chromium では、SVG の要素に `transform` の動きを当てる間、その要素の `scale` が効かないので、動かす要素と分ける。
          className={numberEmphasisTransitionClassName}
          style={{
            scale: getBeadScale(bead, nearestToSelected),
            transformOrigin: "0 0",
          }}
        >
          <g transform={end ? `rotate(${end.outwardAngle})` : undefined}>
            {children}
          </g>
        </g>
      </g>
    </g>
  );
}
