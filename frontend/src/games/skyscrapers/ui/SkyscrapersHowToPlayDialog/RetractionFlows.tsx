import { HowToPlayFlowFigures } from "@/components/HowToPlayFlowFigures";
import {
  ExampleCity,
  SKYSCRAPERS_EXAMPLE_CELL,
  SKYSCRAPERS_EXAMPLE_GROUND_PADDING,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/ExampleCity";
import {
  retractionFlowRange,
  retractionFlows,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/figure-boards";
import {
  SKYSCRAPERS_RETRACTION_LABEL,
  SKYSCRAPERS_RETRACTION_UNIT,
} from "@/games/skyscrapers/ui/score-vocabulary";

const flows = Object.values(retractionFlows);
const mostFrames = Math.max(...flows.map(({ frames }) => frames.length));

/** 矢印の名前（3字と 20px の矢印の大きい方）と間（8px）を除いて、いちばん長い流れが面の幅に収まる大きさ。 */
const frameWidth = `min(${SKYSCRAPERS_EXAMPLE_CELL} + ${SKYSCRAPERS_EXAMPLE_GROUND_PADDING}, (100cqw - ${mostFrames - 1} * (3 * var(--text-supporting) + 1rem)) / ${mostFrames})`;

export function RetractionFlows() {
  return (
    <HowToPlayFlowFigures
      renderFrame={(session) => (
        <span inert className="flex">
          <ExampleCity
            session={session}
            shownRange={retractionFlowRange}
            groundWidth={frameWidth}
          />
        </span>
      )}
      figures={flows.map(({ frames, steps, caption, retractionCount }) => ({
        frames,
        steps,
        caption,
        count: {
          label: SKYSCRAPERS_RETRACTION_LABEL,
          value: `${retractionCount}${SKYSCRAPERS_RETRACTION_UNIT}`,
        },
      }))}
    />
  );
}
