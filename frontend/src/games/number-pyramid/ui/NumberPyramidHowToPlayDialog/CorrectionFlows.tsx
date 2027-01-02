import { HowToPlayFlowFigures } from "@/components/HowToPlayFlowFigures";
import { ExampleBoard } from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/ExampleBoard";
import type { NumberPyramidCorrectionFlow } from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/figure-boards";
import { NUMBER_PYRAMID_CORRECTION_LABEL } from "@/games/number-pyramid/ui/score-vocabulary";

/** 2マスの盤3つと、3文字の矢印の言葉2つが、`HowToPlayFlowFigures` の間を挟んで面の幅に収まる大きさ。 */
const flowCellSize =
  "min(3.25rem, (100cqw - 2 * 3 * var(--text-supporting) - 2rem) / 6)";

type CorrectionFlowsProps = {
  flows: readonly NumberPyramidCorrectionFlow[];
};

export function CorrectionFlows({ flows }: CorrectionFlowsProps) {
  return (
    <HowToPlayFlowFigures
      renderFrame={(session) => (
        <span inert className="flex">
          <ExampleBoard session={session} cellSize={flowCellSize} />
        </span>
      )}
      figures={flows.map(({ frames, steps, caption }) => ({
        frames,
        steps,
        caption,
        count: {
          label: NUMBER_PYRAMID_CORRECTION_LABEL,
          value: `${frames.at(-1)?.corrections.count ?? 0}回`,
        },
      }))}
    />
  );
}
