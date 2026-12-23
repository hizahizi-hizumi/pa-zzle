import { HowToPlayFlowFigures } from "@/components/HowToPlayFlowFigures";
import { createFleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { retractionCountFlows } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/HowToPlayFigure";
import { createFleetPuzzleRetractionCountFigure } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/retraction-count-flows";
import { FLEET_PUZZLE_RETRACTED_SHIP_LABEL } from "@/games/fleet-puzzle/ui/score-vocabulary";

/**
 * 3つの姿と2つの矢印を1行に収める。
 * 135px は、6マスを除いた、矢印のまとまり（2 × 約52px）と、その間の幅。
 */
const figureCellSizeClassName =
  "[--fleet-puzzle-figure-cell:min(40px,calc((100cqw-135px)/6))] lg:[--fleet-puzzle-figure-cell:min(56px,calc((100cqw-135px)/6))]";

const figures = retractionCountFlows.map((flow) => ({
  flow,
  figure: createFleetPuzzleRetractionCountFigure(flow),
}));

const pressedOutline = (
  <span
    aria-hidden="true"
    className="pointer-events-none absolute inset-[6%] border-2 border-foreground border-dashed"
  />
);

export function RetractionCountFlows() {
  return (
    <div className={`contents ${figureCellSizeClassName}`}>
      <HowToPlayFlowFigures
        renderFrame={({ figure, pressedCell }) => (
          <HowToPlayFigure
            view={createFleetPuzzleBoardView(figure.board, figure.marks)}
            size="inherited"
            clueBandShown={false}
            label="数え方の流れの姿"
            cellOverlays={
              pressedCell === undefined
                ? undefined
                : new Map([[pressedCell, pressedOutline]])
            }
          />
        )}
        figures={figures.map(({ flow, figure }) => ({
          frames: figure.frames,
          steps: figure.steps,
          returnStep: figure.returnStep,
          caption: flow.caption,
          count: {
            label: FLEET_PUZZLE_RETRACTED_SHIP_LABEL,
            value: `${figure.retractedShipCount}回`,
          },
        }))}
      />
    </div>
  );
}
