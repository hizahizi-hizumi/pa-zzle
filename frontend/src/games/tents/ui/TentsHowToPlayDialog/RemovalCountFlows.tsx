import { HowToPlayFlowFigures } from "@/components/HowToPlayFlowFigures";
import { TENTS_REMOVED_TENT_LABEL } from "@/games/tents/ui/score-vocabulary";
import { CellAreaBox } from "@/games/tents/ui/TentsHowToPlayDialog/CellAreaBox";
import { removalCountFlows } from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/tents/ui/TentsHowToPlayDialog/HowToPlayFigure";
import {
  createTentsRemovalCountFigure,
  type TentsRemovalCountFrame,
} from "@/games/tents/ui/TentsHowToPlayDialog/removal-count-flows";

/**
 * 3つの姿と2つの矢印を1行に収める。
 * 135px は、6マスを除いた、矢印のまとまり（2 × 約52px）と、その間の幅。
 */
const figureCellSizeClassName =
  "[--tents-figure-cell:min(40px,calc((100cqw-135px)/6))] lg:[--tents-figure-cell:min(56px,calc((100cqw-135px)/6))]";

const figures = removalCountFlows.map((flow) => ({
  caption: flow.caption,
  figure: createTentsRemovalCountFigure(flow),
}));

function renderFrame({ figure, pressedCell }: TentsRemovalCountFrame) {
  return (
    <HowToPlayFigure
      figure={figure}
      size="inherited"
      label="数え方の流れの姿"
      overlay={
        pressedCell === undefined ? undefined : (
          <CellAreaBox
            size={figure.board.size}
            cellIndices={[pressedCell]}
            lineNumbers="hidden"
          >
            <span className="absolute inset-[6%] border-2 border-(--camp-number) border-dashed" />
          </CellAreaBox>
        )
      }
    />
  );
}

export function RemovalCountFlows() {
  return (
    <div className={`contents ${figureCellSizeClassName}`}>
      <HowToPlayFlowFigures
        renderFrame={renderFrame}
        figures={figures.map(({ caption, figure }) => ({
          frames: figure.frames,
          steps: figure.steps,
          returnStep: figure.returnStep,
          caption,
          count: {
            label: TENTS_REMOVED_TENT_LABEL,
            value: `${figure.removedTentCount}個`,
          },
        }))}
      />
    </div>
  );
}
