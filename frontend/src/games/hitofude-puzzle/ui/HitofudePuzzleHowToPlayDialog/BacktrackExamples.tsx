import { HowToPlayFlowFigures } from "@/components/HowToPlayFlowFigures";
import { HowToPlayFigure } from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/BacktrackExamples/HowToPlayFigure";
import { playHitofudePuzzleBacktrackFlow } from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/backtrack-flow";
import type {
  HitofudePuzzleHowToPlayBacktrackFlow,
  HitofudePuzzleHowToPlayFlowStep,
} from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/figure-boards";
import { hitofudePuzzleFigureCellClassNames } from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/figure-size";
import { PLAY_OPERATION_PHRASES } from "@/games/play-vocabulary";

type BacktrackExample = {
  flow: HitofudePuzzleHowToPlayBacktrackFlow;
  caption: string;
};

type BacktrackExamplesProps = {
  examples: readonly BacktrackExample[];
};

function nameStep(step: HitofudePuzzleHowToPlayFlowStep): string {
  switch (step.kind) {
    case "press":
      return "押す";
    case "trace":
      return "なぞる";
    case "pressAndTrace":
      return "押して/なぞる";
    case "undo":
      return PLAY_OPERATION_PHRASES.undo;
  }
}

function describeStep(
  step: HitofudePuzzleHowToPlayFlowStep,
  addedBacktracks: number,
): string {
  const name = nameStep(step);
  return addedBacktracks > 0 ? `${name}/＋${addedBacktracks}回` : name;
}

export function BacktrackExamples({ examples }: BacktrackExamplesProps) {
  return (
    <div className={`contents ${hitofudePuzzleFigureCellClassNames.flowFrame}`}>
      <HowToPlayFlowFigures
        renderFrame={(frame) => (
          <HowToPlayFigure
            board={frame.board}
            path={frame.path}
            pressedCell={frame.pressedCell}
          />
        )}
        figures={examples.map(({ flow, caption }) => {
          const { frames, backtrackCount } =
            playHitofudePuzzleBacktrackFlow(flow);
          return {
            frames: frames.map((frame) => ({ ...frame, board: flow.board })),
            steps: flow.steps.map((step, index) =>
              describeStep(step, frames[index + 1]?.addedBacktracks ?? 0),
            ),
            caption,
            count: { label: "引き直し", value: `${backtrackCount}回` },
          };
        })}
      />
    </div>
  );
}
