import { HowToPlayFlowFigures } from "@/components/HowToPlayFlowFigures";
import { HowToPlayFigure } from "@/games/lights-off/ui/LightsOffHowToPlayDialog/HowToPlayFigure";
import { lightsOffRemovalCountFigures } from "@/games/lights-off/ui/LightsOffHowToPlayDialog/removal-count-flows";
import { LIGHTS_OFF_REMOVED_MARK_LABEL } from "@/games/lights-off/ui/score-vocabulary";

export function RemovalCountFlows() {
  return (
    <HowToPlayFlowFigures
      renderFrame={({ figure, pressedCellIndex }) => (
        <span inert className="flex">
          <HowToPlayFigure
            figure={figure}
            size="flow"
            outlinedCellIndex={pressedCellIndex}
          />
        </span>
      )}
      figures={lightsOffRemovalCountFigures.map(
        ({ frames, steps, caption, removedMarkCount }) => ({
          frames,
          steps,
          caption,
          count: {
            label: LIGHTS_OFF_REMOVED_MARK_LABEL,
            value: `${removedMarkCount}個`,
          },
        }),
      )}
    />
  );
}
