import { HowToPlayFlowFigures } from "@/components/HowToPlayFlowFigures";
import type { HakoiriMusumeDirection } from "@/games/hakoiri-musume/puzzle/rules";
import { hakoiriMusumeFigureCellClassNames } from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/figure-size";
import { HowToPlayFigure } from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/HowToPlayFigure";
import {
  type HakoiriMusumeMoveCountStep,
  moveCountFlowLayout,
  moveCountFlows,
} from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/move-count-flow";
import { PLAY_OPERATION_PHRASES } from "@/games/play-vocabulary";

const directionPhrases = {
  up: "上へ/動かす",
  right: "右へ/動かす",
  down: "下へ/動かす",
  left: "左へ/動かす",
} as const satisfies Record<HakoiriMusumeDirection, string>;

const flowCaptions = {
  samePiece: "同じ駒を/続けて/動かす",
  otherPiece: "別の駒を/動かす",
  returned: "同じ駒を/続けて/動かして/元の所へ/戻す",
  undone: `駒を/動かしてから/「${PLAY_OPERATION_PHRASES.undo}」で/取り消す`,
} as const satisfies Record<keyof typeof moveCountFlows, string>;

const flowNames = Object.keys(
  moveCountFlows,
) as (keyof typeof moveCountFlows)[];

function describeStep(step: HakoiriMusumeMoveCountStep): string {
  return step.kind === "undo"
    ? PLAY_OPERATION_PHRASES.undo
    : directionPhrases[step.direction];
}

export function MoveCountExamples() {
  return (
    <div className={hakoiriMusumeFigureCellClassNames.flow}>
      <HowToPlayFlowFigures
        renderFrame={({ pieces, operatedPieceIndex }) => (
          <HowToPlayFigure
            layout={moveCountFlowLayout}
            pieces={pieces}
            operatedPieceIndex={operatedPieceIndex}
          />
        )}
        figures={flowNames.map((name) => {
          const { frames, steps, moveCount } = moveCountFlows[name];
          return {
            frames,
            steps: steps.map(describeStep),
            caption: flowCaptions[name],
            count: { label: "手数", value: `${moveCount}手` },
          };
        })}
      />
    </div>
  );
}
