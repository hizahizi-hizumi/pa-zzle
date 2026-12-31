import { BODY_WIDTH } from "@/games/number-snake/ui/board/board-geometry";
import type { CompletedSnake } from "@/games/number-snake/ui/board/NumberSnakeBoard/completed-snake";
import {
  BEAD_RADIUS,
  getBeadPath,
} from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeFigure/bead-shape";
import { NumberSnakeEyes } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeFigure/NumberSnakeBead/NumberSnakeEyes";
import { NumberSnakeBeadFrame } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeFigure/NumberSnakeBeadFrame";
import type { NumberBead } from "@/games/number-snake/ui/board/NumberSnakeBoard/number-beads";

type NumberSnakeCompletedBodyProps = {
  snake: CompletedSnake;
  tailAndHead: readonly NumberBead[];
};

const endScales = { tail: BODY_WIDTH / 2 / BEAD_RADIUS, head: 1 } as const;

export function NumberSnakeCompletedBody({
  snake: { path, crossings },
  tailAndHead,
}: NumberSnakeCompletedBodyProps) {
  return (
    <>
      <g stroke="var(--snake-completed)" strokeWidth={BODY_WIDTH}>
        <path data-completed-body="" d={path} />
        {crossings.map(({ number, outlinePath, outlineWidth, facePath }) => (
          <g key={number}>
            <path
              d={outlinePath}
              stroke="var(--play-ground-color)"
              strokeWidth={outlineWidth}
            />
            <path d={facePath} />
          </g>
        ))}
      </g>
      {tailAndHead.map((bead) => (
        <NumberSnakeBeadFrame
          key={bead.number}
          bead={bead}
          nearestToSelected={false}
        >
          <g transform={`scale(${endScales[bead.end?.kind ?? "tail"]})`}>
            <path
              d={getBeadPath(bead, false)}
              className="fill-(--snake-completed)"
            />
            {bead.end?.kind === "head" && (
              <NumberSnakeEyes snoutShortened={false} />
            )}
          </g>
        </NumberSnakeBeadFrame>
      ))}
    </>
  );
}
