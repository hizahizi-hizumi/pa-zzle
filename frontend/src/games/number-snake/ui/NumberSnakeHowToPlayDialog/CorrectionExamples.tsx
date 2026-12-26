import type { ReactNode } from "react";

import { HowToPlayFlowFigures } from "@/components/HowToPlayFlowFigures";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { NumberSnakeBoard } from "@/games/number-snake/ui/board/NumberSnakeBoard";
import {
  type NumberSnakeCorrectionFrame,
  playNumberSnakeCorrectionFlow,
} from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/correction-flow";
import type { NumberSnakeCorrectionFlow } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-boards";
import { getFlowBoardWidth } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-size";
import { numberSnakeGroundDesign } from "@/games/number-snake/ui/number-snake-ground-design";
import { NUMBER_SNAKE_CORRECTION_LABEL } from "@/games/number-snake/ui/score-vocabulary";

const scene = getPlaySceneAttributes(numberSnakeGroundDesign);

type CorrectionExample = {
  flow: NumberSnakeCorrectionFlow;
  step: string;
  caption: string;
};

type CorrectionExamplesProps = {
  examples: readonly CorrectionExample[];
};

function ignorePress() {}

function renderOperatedMarks(
  cellIndices: readonly number[],
): ReadonlyMap<number, ReactNode> {
  return new Map(
    cellIndices.map((cellIndex) => [
      cellIndex,
      <span
        key={cellIndex}
        data-operated-cell={cellIndex}
        className="absolute inset-0 rounded-[24%] border-(length:--border-width-strong) border-black/60"
      />,
    ]),
  );
}

function renderFrame({
  board,
  numbers,
  operatedCellIndices,
}: NumberSnakeCorrectionFrame): ReactNode {
  return (
    <span
      {...scene}
      inert
      className="block aspect-square"
      style={{ ...scene.style, width: getFlowBoardWidth(board.size) }}
    >
      <NumberSnakeBoard
        board={board}
        numbers={numbers}
        interactionDisabled
        cellOverlays={renderOperatedMarks(operatedCellIndices)}
        onPressCell={ignorePress}
      />
    </span>
  );
}

export function CorrectionExamples({ examples }: CorrectionExamplesProps) {
  return (
    <HowToPlayFlowFigures
      renderFrame={renderFrame}
      figures={examples.map(({ flow, step, caption }) => {
        const { frames, correctionCount } = playNumberSnakeCorrectionFlow(flow);
        return {
          frames,
          steps: [step],
          caption,
          count: {
            label: NUMBER_SNAKE_CORRECTION_LABEL,
            value: `${correctionCount}回`,
          },
        };
      })}
    />
  );
}
