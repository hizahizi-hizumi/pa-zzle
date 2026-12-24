import { HowToPlayExample } from "@/components/HowToPlayExample";
import { listKotobaAteMarkedWords } from "@/games/kotoba-ate/puzzle/rules";
import { getKotobaAteBoardNotice } from "@/games/kotoba-ate/ui/board/board-notice";
import { KotobaAteBoard } from "@/games/kotoba-ate/ui/board/KotobaAteBoard";
import { exhaustedFigure } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-definitions";
import {
  exampleFigureStyle,
  exampleFlapHeight,
  wholeBoardRows,
} from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/figure-size";
import { KeyboardGround } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/KeyboardGround";
import { KotobaAteKeyboard } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard";

const markedWords = listKotobaAteMarkedWords(exhaustedFigure.problem, {
  guesses: exhaustedFigure.guesses,
  draft: "",
});
const noKanaMarks = new Map();

function ignorePress() {}

const noRowSelection = { selectedRowIndex: 0, onSelectRow: ignorePress };

export function ExhaustedFigure() {
  return (
    <HowToPlayExample
      figure={
        <div
          inert
          className="flex flex-col items-center gap-3"
          style={exampleFigureStyle}
        >
          <KotobaAteBoard
            markedWords={markedWords}
            latestWordRevealed
            draft=""
            pendingRomaji=""
            interactionDisabled
            operation={null}
            notice={getKotobaAteBoardNotice({
              operation: null,
              waitingForDictionary: false,
              ended: true,
            })}
            clearedAnswerSpelling={null}
            figure={{ ...wholeBoardRows, flapHeight: exampleFlapHeight }}
          />
          <KeyboardGround>
            <KotobaAteKeyboard
              kanaMarks={noKanaMarks}
              draft=""
              rowSelection={noRowSelection}
              erasable={false}
              complete={false}
              interactionDisabled
              ended
              onPressKana={ignorePress}
              onChangeForm={ignorePress}
              onErase={ignorePress}
              onSubmit={ignorePress}
              onReplay={ignorePress}
              onStartNewProblem={ignorePress}
              figure={{ columns: [], actions: [], hint: null }}
            />
          </KeyboardGround>
        </div>
      }
    />
  );
}
