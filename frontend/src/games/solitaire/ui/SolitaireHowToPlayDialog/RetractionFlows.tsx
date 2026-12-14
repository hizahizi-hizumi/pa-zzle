import { HowToPlayFlowFigures } from "@/components/HowToPlayFlowFigures";
import { PLAY_OPERATION_PHRASES } from "@/games/play-vocabulary";
import { FigureCardSizeScope } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/FigureCardSizeScope";
import { FigureCardWidth } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/FigureCardWidth";
import {
  retractionFlowLayout,
  retractionFlows,
  type SolitaireRetractionFlow,
} from "@/games/solitaire/ui/SolitaireHowToPlayDialog/figure-boards";
import { HowToPlayBoard } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/HowToPlayBoard";
import { SOLITAIRE_RETRACTED_MOVE_LABEL } from "@/games/solitaire/ui/score-vocabulary";

const stepNames = {
  move: "動かす",
  draw: "めくる",
} as const satisfies Record<SolitaireRetractionFlow["step"], string>;

const flowCaptions = ["動かして/取り消す", "めくって/取り消す"] as const;

export function RetractionFlows() {
  return (
    <FigureCardSizeScope size="flowFrame">
      <HowToPlayFlowFigures
        renderFrame={(frame) => (
          <div inert aria-hidden="true">
            <FigureCardWidth>
              {(cardWidth) => (
                <HowToPlayBoard
                  state={frame.state}
                  layout={retractionFlowLayout}
                  cardWidth={cardWidth}
                  columnCardCapacity={2}
                  selectedSource={frame.selectedSource ?? null}
                  operation={null}
                  pressedPile={frame.pressedPile}
                  groundPadding="compact"
                />
              )}
            </FigureCardWidth>
          </div>
        )}
        figures={retractionFlows.map(
          ({ frames, step, retractedMoveCount }, index) => ({
            frames,
            steps: [stepNames[step]],
            returnStep: PLAY_OPERATION_PHRASES.undo,
            caption: flowCaptions[index] ?? "",
            count: {
              label: SOLITAIRE_RETRACTED_MOVE_LABEL,
              value: `${retractedMoveCount}手`,
            },
          }),
        )}
      />
    </FigureCardSizeScope>
  );
}
