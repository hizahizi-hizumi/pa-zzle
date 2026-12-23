import type { LoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import { getCellCenter } from "@/games/loop-puzzle/ui/board/board-geometry";
import type { Sheep, SheepPose } from "@/games/loop-puzzle/ui/board/flock";
import { loopClearParts } from "@/games/loop-puzzle/ui/board/play-loop-clear";

type SheepFigureProps = {
  board: LoopPuzzleBoard;
  sheep: Sheep;
  /** 柵が閉じた所からの近さの順。 */
  arrivalOrder: number;
};

const FLEECE_PATH =
  "M-.2 .06A.09 .09 0 0 1 -.21 -.09A.1 .1 0 0 1 -.08 -.17A.11 .11 0 0 1 .09 -.16A.1 .1 0 0 1 .19 -.04A.09 .09 0 0 1 .15 .09A.1 .1 0 0 1 0 .12A.1 .1 0 0 1 -.2 .06Z";

const headTransforms = {
  standing: "translate(.2 -.07)",
  grazing: "translate(.22 .09) rotate(38)",
} as const satisfies Record<SheepPose, string>;

export function SheepFigure({
  board,
  sheep: { cell, pose, facesLeft },
  arrivalOrder,
}: SheepFigureProps) {
  const { x, y } = getCellCenter(board, cell);
  return (
    <g transform={`translate(${x} ${y})${facesLeft ? " scale(-1 1)" : ""}`}>
      <g {...{ [loopClearParts.sheep]: arrivalOrder }}>
        <ellipse
          cx={0.02}
          cy={0.215}
          rx={0.23}
          ry={0.05}
          className="fill-(--pasture-sheep-shade)"
        />
        <path
          d="M-.11 .08V.2M-.03 .1V.21M.05 .1V.21M.12 .08V.2"
          strokeWidth={0.05}
          strokeLinecap="round"
          className="stroke-(--pasture-sheep-skin)"
        />
        <path
          d={FLEECE_PATH}
          strokeWidth={0.03}
          strokeLinejoin="round"
          className="fill-(--pasture-wool) stroke-(--pasture-sheep-shade)"
        />
        <g
          transform={headTransforms[pose]}
          className="fill-(--pasture-sheep-skin)"
        >
          <ellipse rx={0.072} ry={0.092} />
          <ellipse cx={-0.075} cy={-0.045} rx={0.05} ry={0.026} />
          <circle
            cx={0.018}
            cy={-0.022}
            r={0.015}
            className="fill-(--pasture-wool)"
          />
        </g>
      </g>
    </g>
  );
}
