import { HowToPlayGoalCrossFade } from "@/components/HowToPlayGoalCrossFade";
import { applySolitaireMove } from "@/games/solitaire/puzzle/rules";
import type { SolitaireState } from "@/games/solitaire/puzzle/state";
import { SOLITAIRE_TIGHT_CARD_OFFSET_RATIO } from "@/games/solitaire/ui/board/board-geometry";
import { FigureCardSizeScope } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/FigureCardSizeScope";
import { FigureCardWidth } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/FigureCardWidth";
import { goalFigure } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/figure-boards";
import { HowToPlayBoard } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/HowToPlayBoard";

const goalState = goalFigure.moves.reduce<SolitaireState>(
  (state, move) => applySolitaireMove(state, move) ?? state,
  goalFigure.start,
);

export function GoalPlayback() {
  return (
    <FigureCardSizeScope size="goal">
      <FigureCardWidth>
        {(cardWidth, areaWidth) => {
          function renderBoard(state: SolitaireState) {
            return (
              <div role="img" aria-label="ゴールの盤面">
                <HowToPlayBoard
                  state={state}
                  layout={goalFigure.layout}
                  cardWidth={cardWidth}
                  columnCardCapacity={goalFigure.columnCardCapacity}
                  cardOffsetRatio={SOLITAIRE_TIGHT_CARD_OFFSET_RATIO}
                  selectedSource={null}
                  operation={null}
                  groundWidth={areaWidth}
                />
              </div>
            );
          }
          return (
            <HowToPlayGoalCrossFade
              start={renderBoard(goalFigure.start)}
              goal={renderBoard(goalState)}
              skipLabel="運び終えた姿まで飛ばす"
            />
          );
        }}
      </FigureCardWidth>
    </FigureCardSizeScope>
  );
}
