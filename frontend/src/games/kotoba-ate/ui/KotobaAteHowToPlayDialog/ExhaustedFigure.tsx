import { HowToPlayExample } from "@/components/HowToPlayExample";
import { createKotobaAteDraft } from "@/games/kotoba-ate/puzzle/draft";
import {
  listKotobaAteMarkedWords,
  listKotobaAteOpenedKana,
} from "@/games/kotoba-ate/puzzle/rules";
import { EXHAUSTED_NOTICE_LABEL } from "@/games/kotoba-ate/ui/board/board-notice";
import { KotobaAteBoard } from "@/games/kotoba-ate/ui/board/KotobaAteBoard";
import { revealedKotobaAteWord } from "@/games/kotoba-ate/ui/board/use-word-reveal";
import { ExampleFigure } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/ExampleFigure";
import { exhaustedFigure } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-definitions";
import { KotobaAteKeyboard } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard";

const markedWords = listKotobaAteMarkedWords(
  exhaustedFigure.problem,
  exhaustedFigure,
);
const openedKana = listKotobaAteOpenedKana(exhaustedFigure.problem);
const emptyDraft = createKotobaAteDraft(openedKana.length);
const noKanaMarks = new Map();

function ignorePress() {}

const noRowSelection = { selectedRowIndex: 0, onSelectRow: ignorePress };

export function ExhaustedFigure() {
  return (
    <HowToPlayExample
      figure={
        <div inert>
          <ExampleFigure
            rows="all"
            board={
              <KotobaAteBoard
                openedKana={openedKana}
                markedWords={markedWords}
                reveal={revealedKotobaAteWord}
                draft={emptyDraft}
                pendingRomaji=""
                interactionDisabled
                operation={null}
                notice={EXHAUSTED_NOTICE_LABEL}
                clearedAnswerSpelling={null}
                onPressSlot={ignorePress}
                onPressUnlocatedKana={ignorePress}
              />
            }
            keyboard={
              <KotobaAteKeyboard
                kanaMarks={noKanaMarks}
                changeableKana={null}
                rowSelection={noRowSelection}
                erasable={false}
                guessesLeft={0}
                complete={false}
                interactionDisabled
                ended
                cleared={false}
                onPressKana={ignorePress}
                onChangeForm={ignorePress}
                onErase={ignorePress}
                onSubmit={ignorePress}
                onReplay={ignorePress}
                onStartNewProblem={ignorePress}
                figure={{ columns: [], actions: [], hint: null }}
              />
            }
          />
        </div>
      }
    />
  );
}
