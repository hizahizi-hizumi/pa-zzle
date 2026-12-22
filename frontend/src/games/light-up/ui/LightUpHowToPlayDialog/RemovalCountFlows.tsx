import { HowToPlayFlowFigures } from "@/components/HowToPlayFlowFigures";
import { removalCountFlows } from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/light-up/ui/LightUpHowToPlayDialog/HowToPlayFigure";
import { createLightUpRemovalCountFigure } from "@/games/light-up/ui/LightUpHowToPlayDialog/removal-count-flows";
import { LIGHT_UP_REMOVED_BULB_LABEL } from "@/games/light-up/ui/score-vocabulary";

/**
 * 3つの姿と2つの矢印を1行に収める。
 * 150px は、6マスを除いた、姿の外枠・目地（3 × 5px）、矢印のまとまり（2 × 約52px）、その間の幅。
 */
const figureCellSizeClassName =
  "[--light-up-figure-cell:min(40px,calc((100cqw-150px)/6))] lg:[--light-up-figure-cell:min(56px,calc((100cqw-150px)/6))]";

const figures = removalCountFlows.map((flow) => ({
  flow,
  figure: createLightUpRemovalCountFigure(flow),
}));

export function RemovalCountFlows() {
  return (
    <div className={`contents ${figureCellSizeClassName}`}>
      <HowToPlayFlowFigures
        renderFrame={(frame, previous) => (
          <HowToPlayFigure
            figure={frame.figure}
            size="inherited"
            label="数え方の流れの姿"
            outlinedCell={
              previous === undefined ? undefined : frame.pressedCell
            }
          />
        )}
        figures={figures.map(({ flow, figure }) => ({
          frames: figure.frames,
          steps: figure.steps,
          returnStep: figure.returnStep,
          caption: flow.caption,
          count: {
            label: LIGHT_UP_REMOVED_BULB_LABEL,
            value: `${figure.removedBulbCount}台`,
          },
        }))}
      />
    </div>
  );
}
