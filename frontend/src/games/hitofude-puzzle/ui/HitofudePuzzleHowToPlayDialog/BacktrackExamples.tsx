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
    // どの矢印の列も、いちばん長い行の幅にそろうので、文節で2行に分け、盤面を小さくしない。
    case "pressAndTrace":
      return "押して/なぞる";
    case "undo":
      return PLAY_OPERATION_PHRASES.undo;
  }
}

// 合計の引き直しがどの操作から生じたか読めるようにする。
function describeStep(
  step: HitofudePuzzleHowToPlayFlowStep,
  addedBacktracks: number,
): string {
  const name = nameStep(step);
  return addedBacktracks > 0 ? `${name}/＋${addedBacktracks}回` : name;
}

// 押した場所をどの例でも同じ枠で示し、矢印のラベルで盤面を縮めない。
export function BacktrackExamples({ examples }: BacktrackExamplesProps) {
  return (
    // 図のマスの大きさを CSS 変数で渡す。自分では箱を作らず、図の並びを変えない。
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
