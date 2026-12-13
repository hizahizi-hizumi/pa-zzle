import { HowToPlayFlowFigures } from "@/components/HowToPlayFlowFigures";
import type { IceFloorMazeDirection } from "@/games/ice-floor-maze/puzzle/rules";
import { iceFloorMazeFigureCellClassNames } from "@/games/ice-floor-maze/ui/IceFloorMazeHowToPlayDialog/figure-size";
import { HowToPlayFigure } from "@/games/ice-floor-maze/ui/IceFloorMazeHowToPlayDialog/HowToPlayFigure";
import {
  type IceFloorMazeMoveCountFlow,
  type IceFloorMazeMoveCountStep,
  moveCountFlowBoard,
} from "@/games/ice-floor-maze/ui/IceFloorMazeHowToPlayDialog/move-count-flow";
import { PLAY_OPERATION_PHRASES } from "@/games/play-vocabulary";

type MoveCountExample = {
  flow: IceFloorMazeMoveCountFlow;
  caption: string;
};

type MoveCountExamplesProps = {
  examples: readonly MoveCountExample[];
};

const directionNames = {
  up: "上へ",
  right: "右へ",
  down: "下へ",
  left: "左へ",
} as const satisfies Record<IceFloorMazeDirection, string>;

function describeStep(step: IceFloorMazeMoveCountStep, moved: boolean): string {
  if (step.kind === "undo") {
    return PLAY_OPERATION_PHRASES.undo;
  }
  const direction = directionNames[step.direction];
  return moved ? `${direction}/滑る` : `${direction}は/動けず`;
}

export function MoveCountExamples({ examples }: MoveCountExamplesProps) {
  return (
    <div className={iceFloorMazeFigureCellClassNames.flowFrame}>
      <HowToPlayFlowFigures
        renderFrame={(frame) => (
          <HowToPlayFigure
            board={moveCountFlowBoard}
            state={frame.state}
            goal={null}
            trail={frame.trail}
          />
        )}
        figures={examples.map(({ flow, caption }) => ({
          frames: flow.frames,
          steps: flow.steps.map((step, index) =>
            describeStep(
              step,
              (flow.frames[index + 1]?.trail ?? null) !== null,
            ),
          ),
          caption,
          count: { label: "手数", value: `${flow.moveCount}手` },
        }))}
      />
    </div>
  );
}
