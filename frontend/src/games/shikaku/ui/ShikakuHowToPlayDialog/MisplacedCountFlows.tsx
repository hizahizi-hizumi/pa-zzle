import { HowToPlayFlowFigures } from "@/components/HowToPlayFlowFigures";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { getShikakuCellPosition } from "@/games/shikaku/puzzle/board";
import { getRectangleBoxStyle } from "@/games/shikaku/ui/board/board-geometry";
import { ShikakuBoard } from "@/games/shikaku/ui/board/ShikakuBoard";
import {
  misplacedCountBoard,
  misplacedCountFlows,
} from "@/games/shikaku/ui/ShikakuHowToPlayDialog/figure-boards";
import {
  getShikakuFlowFrameStyle,
  shikakuFlowCellClassName,
} from "@/games/shikaku/ui/ShikakuHowToPlayDialog/figure-size";
import {
  playShikakuMisplacedCountFlow,
  type ShikakuMisplacedCountFrame,
} from "@/games/shikaku/ui/ShikakuHowToPlayDialog/misplaced-count-flow";
import { SHIKAKU_MISPLACED_RECTANGLE_LABEL } from "@/games/shikaku/ui/score-vocabulary";
import { shikakuGroundDesign } from "@/games/shikaku/ui/shikaku-ground-design";
import { cn } from "@/lib/utils";

const playScene = getPlaySceneAttributes(shikakuGroundDesign);

function ignoreOperation() {}

function getCellBoxStyle(cellIndex: number) {
  const { row, column } = getShikakuCellPosition(
    misplacedCountBoard,
    cellIndex,
  );
  return getRectangleBoxStyle(misplacedCountBoard, {
    top: row,
    left: column,
    height: 1,
    width: 1,
  });
}

function renderFrame({ rectangles, pressedCell }: ShikakuMisplacedCountFrame) {
  return (
    <span
      {...playScene}
      inert
      className={cn(
        "block shrink-0 [clip-path:inset(0)]",
        shikakuFlowCellClassName,
      )}
      style={{
        ...playScene.style,
        ...getShikakuFlowFrameStyle(misplacedCountBoard),
      }}
    >
      <span className="relative block size-full">
        <ShikakuBoard
          board={misplacedCountBoard}
          rectangles={rectangles}
          interactionDisabled
          onDrawRectangle={ignoreOperation}
          onRemoveRectangle={ignoreOperation}
        />
        {pressedCell !== null && (
          <span
            data-pressed-cell={pressedCell}
            className="absolute border-2 border-play-line border-dashed"
            style={getCellBoxStyle(pressedCell)}
          />
        )}
      </span>
    </span>
  );
}

const figures = misplacedCountFlows.map((flow) => ({
  caption: flow.caption,
  ...playShikakuMisplacedCountFlow(flow),
}));

export function MisplacedCountFlows() {
  return (
    <HowToPlayFlowFigures
      renderFrame={renderFrame}
      figures={figures.map(({ frames, steps, caption, misplacedCount }) => ({
        frames,
        steps,
        caption,
        count: {
          label: SHIKAKU_MISPLACED_RECTANGLE_LABEL,
          value: `${misplacedCount}回`,
        },
      }))}
    />
  );
}
