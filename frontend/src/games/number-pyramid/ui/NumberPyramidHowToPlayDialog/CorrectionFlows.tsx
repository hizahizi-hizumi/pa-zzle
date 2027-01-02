import { HowToPlayFlowFigures } from "@/components/HowToPlayFlowFigures";
import { ExampleBoard } from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/ExampleBoard";
import { correctionFlows } from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/figure-boards";

/** 2マスの盤3つと、3文字の矢印の言葉2つが、`HowToPlayFlowFigures` の間を挟んで面の幅に収まる大きさ。 */
const flowCellSize =
  "min(3.25rem, (100cqw - 2 * 3 * var(--text-supporting) - 2rem) / 6)";

export function CorrectionFlows() {
  return (
    <HowToPlayFlowFigures
      renderFrame={(session) => (
        <span inert className="flex">
          <ExampleBoard session={session} cellSize={flowCellSize} />
        </span>
      )}
      figures={correctionFlows.map(
        ({ frames, steps, caption, correctionCount }) => ({
          frames,
          steps,
          caption,
          count: { label: "入れ直し", value: `${correctionCount}回` },
        }),
      )}
    />
  );
}
