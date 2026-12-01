import { listFukumenzanLetters } from "@/games/fukumenzan/puzzle/equation";
import {
  listFukumenzanLeadingZeroLetters,
  listFukumenzanMiscalculatedColumns,
} from "@/games/fukumenzan/puzzle/rules";
import { FukumenzanEquationBoard } from "@/games/fukumenzan/ui/board/FukumenzanEquationBoard";
import { createExamplePuzzleState } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/example-board";
import {
  type FukumenzanHowToPlayExample,
  howToPlayProblem,
} from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/example-definitions";
import {
  candidateFigureStyle,
  exampleFigureClassName,
  getExampleEquationStyle,
} from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/figure-size";
import {
  getStaticLetterHandlers,
  ignoreFigureEvent,
} from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/static-input";
import { getExampleEquationAttributes } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/use-equation-grid";

type EquationFigureProps = {
  figure: Pick<FukumenzanHowToPlayExample, "placed" | "candidates">;
  label: string;
};

const letters = listFukumenzanLetters(howToPlayProblem);

/**
 * 押せない図にする、本番の盤面部品で描いた式。何も選んでいない本番の姿で、書いた候補を見せる。
 * 先頭の0と計算違いの知らせは本番と同じ関数で求める。
 */
export function EquationFigure({ figure, label }: EquationFigureProps) {
  const puzzleState = createExamplePuzzleState(figure);

  return (
    <div
      role="img"
      aria-label={label}
      inert
      className={exampleFigureClassName}
      style={candidateFigureStyle}
    >
      <div
        {...getExampleEquationAttributes(howToPlayProblem)}
        className="[container-type:size]"
        style={getExampleEquationStyle(howToPlayProblem)}
      >
        <FukumenzanEquationBoard
          problem={howToPlayProblem}
          letters={letters}
          puzzleState={puzzleState}
          leadingZeroLetters={listFukumenzanLeadingZeroLetters(
            howToPlayProblem,
            puzzleState,
          )}
          miscalculatedColumns={listFukumenzanMiscalculatedColumns(
            howToPlayProblem,
            puzzleState,
          )}
          selection={null}
          drag={null}
          clearing={false}
          interactionDisabled
          getLetterHandlers={getStaticLetterHandlers}
          onClearAnimationComplete={ignoreFigureEvent}
        />
      </div>
    </div>
  );
}
