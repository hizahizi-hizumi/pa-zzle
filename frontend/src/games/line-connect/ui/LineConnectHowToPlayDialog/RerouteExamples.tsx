import { HowToPlayFlowFigures } from "@/components/HowToPlayFlowFigures";
import type {
  LineConnectHowToPlayFlowStep,
  LineConnectHowToPlayRerouteFlow,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-boards";
import { lineConnectFigureCellClassNames } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-size";
import { HowToPlayFigure } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/RerouteExamples/HowToPlayFigure";
import { playLineConnectRerouteFlow } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/reroute-flow";
import { LINE_CONNECT_REROUTE_LABEL } from "@/games/line-connect/ui/score-vocabulary";
import { PLAY_OPERATION_PHRASES } from "@/games/play-vocabulary";

type RerouteExample = {
  flow: LineConnectHowToPlayRerouteFlow;
  caption: string;
};

type RerouteExamplesProps = {
  examples: readonly RerouteExample[];
};

function nameStep(step: LineConnectHowToPlayFlowStep): string {
  switch (step.kind) {
    case "trace":
      return "なぞる";
    case "undo":
      return PLAY_OPERATION_PHRASES.undo;
  }
}

// 合計の引き直しが、どの操作で増えたか読めるようにする。
function describeStep(
  step: LineConnectHowToPlayFlowStep,
  addedReroutes: number,
): string {
  const name = nameStep(step);
  return addedReroutes > 0 ? `${name}/＋${addedReroutes}回` : name;
}

export function RerouteExamples({ examples }: RerouteExamplesProps) {
  return (
    // 図のマスの大きさを CSS 変数で渡す。自分では箱を作らず、図の並びを変えない。
    <div className={`contents ${lineConnectFigureCellClassNames.flowFrame}`}>
      <HowToPlayFlowFigures
        renderFrame={({ board, drawing }) => (
          <HowToPlayFigure board={board} drawing={drawing} />
        )}
        figures={examples.map(({ flow, caption }) => {
          const { frames, rerouteCount } = playLineConnectRerouteFlow(flow);
          return {
            frames: frames.map(({ drawing }) => ({
              board: flow.board,
              drawing,
            })),
            steps: flow.steps.map((step, index) =>
              describeStep(step, frames[index + 1]?.addedReroutes ?? 0),
            ),
            caption,
            count: {
              label: LINE_CONNECT_REROUTE_LABEL,
              value: `${rerouteCount}回`,
            },
          };
        })}
      />
    </div>
  );
}
