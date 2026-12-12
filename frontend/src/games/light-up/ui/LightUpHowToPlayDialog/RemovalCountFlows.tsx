import { HowToPlayFlowFigures } from "@/components/HowToPlayFlowFigures";
import { removalCountFlows } from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/light-up/ui/LightUpHowToPlayDialog/HowToPlayFigure";
import { createLightUpRemovalCountFigure } from "@/games/light-up/ui/LightUpHowToPlayDialog/removal-count-flows";
import { LIGHT_UP_REMOVED_BULB_LABEL } from "@/games/light-up/ui/score-vocabulary";

/**
 * 図のマスの大きさ。広い画面ではルールの例と同じ大きさにし、狭い画面では3つの姿と2つの矢印が1行に収まる大きさまで小さくする。
 * 1行の幅は、6マスと姿の外枠・目地（3 × 5px）、矢印のまとまり（2 × 約52px）、その間。
 */
const figureCellSizeClassName =
  "[--light-up-figure-cell:min(40px,calc((100cqw-150px)/6))] lg:[--light-up-figure-cell:min(56px,calc((100cqw-150px)/6))]";

const figures = removalCountFlows.map((flow) => ({
  flow,
  figure: createLightUpRemovalCountFigure(flow),
}));

/**
 * 外した電球に数える消し方と数えない消し方を、ルールの例と同じ面に、電球を置いた直後から消した後までの姿の流れで並べる。
 * 2つ目からの姿では、その前に押した床を無彩の枠で囲む。数えた値は本番の session で同じ手を進めて求める。
 */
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
            value: `${figure.removedBulbCount}個`,
          },
        }))}
      />
    </div>
  );
}
