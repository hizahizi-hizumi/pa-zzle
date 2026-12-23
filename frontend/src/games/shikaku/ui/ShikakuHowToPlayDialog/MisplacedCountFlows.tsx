import { HowToPlayFlowFigures } from "@/components/HowToPlayFlowFigures";
import { getRectangleBoxStyle } from "@/games/shikaku/ui/board/board-geometry";
import { ShikakuBoard } from "@/games/shikaku/ui/board/ShikakuBoard";
import { misplacedCountFlows } from "@/games/shikaku/ui/ShikakuHowToPlayDialog/figure-boards";
import {
  getShikakuFigureBoxStyle,
  shikakuFlowCellClassName,
} from "@/games/shikaku/ui/ShikakuHowToPlayDialog/figure-size";
import {
  playShikakuMisplacedCountFlow,
  type ShikakuMisplacedCountFrame,
} from "@/games/shikaku/ui/ShikakuHowToPlayDialog/misplaced-count-flow";
import { SHIKAKU_MISPLACED_RECTANGLE_LABEL } from "@/games/shikaku/ui/score-vocabulary";
import { cn } from "@/lib/utils";

function ignoreOperation() {}

function renderFrame({
  board,
  rectangles,
  operatedArea,
}: ShikakuMisplacedCountFrame) {
  return (
    <span
      inert
      className={cn("block shrink-0", shikakuFlowCellClassName)}
      style={getShikakuFigureBoxStyle(board)}
    >
      <span className="relative block size-full">
        <ShikakuBoard
          board={board}
          rectangles={rectangles}
          interactionDisabled
          onDrawRectangle={ignoreOperation}
          onRemoveRectangle={ignoreOperation}
        />
        {operatedArea && (
          <span
            data-operated-area=""
            className="absolute border-2 border-white outline-2 outline-black/70"
            style={getRectangleBoxStyle(board, operatedArea)}
          />
        )}
      </span>
    </span>
  );
}

const figures = misplacedCountFlows.map((flow) => ({
  flow,
  figure: playShikakuMisplacedCountFlow(flow),
}));

export function MisplacedCountFlows() {
  return (
    <HowToPlayFlowFigures
      renderFrame={renderFrame}
      figures={figures.map(({ flow, figure }) => ({
        frames: figure.frames,
        steps: [flow.move.step],
        returnStep: flow.returnMove?.step,
        caption: flow.caption,
        count: {
          label: SHIKAKU_MISPLACED_RECTANGLE_LABEL,
          value: `${figure.misplacedCount}回`,
        },
      }))}
    />
  );
}
