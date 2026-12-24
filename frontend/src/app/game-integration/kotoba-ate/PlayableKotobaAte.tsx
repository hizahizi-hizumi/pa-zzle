import { kotobaAteCatalogEntry } from "@/app/game-integration/kotoba-ate/kotoba-ate-catalog-entry";
import {
  type CompletedGamePlay,
  usePlayableGame,
} from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { createKotobaAteDiagnosticSnapshot } from "@/games/kotoba-ate/diagnostics";
import type { KotobaAteDifficulty } from "@/games/kotoba-ate/difficulty";
import {
  type KotobaAteResult,
  useKotobaAtePlay,
} from "@/games/kotoba-ate/play/use-kotoba-ate-play";
import { createKotobaAtePlayAttemptProgress } from "@/games/kotoba-ate/play-attempt";
import {
  createKotobaAtePlayRecord,
  kotobaAtePlayRecordDefinition,
} from "@/games/kotoba-ate/play-record";
import type { KotobaAteProblemIdentity } from "@/games/kotoba-ate/problem/problem";
import { selectKotobaAteProblemById } from "@/games/kotoba-ate/problem-selection";
import { KotobaAteDiagnostics } from "@/games/kotoba-ate/ui/KotobaAteDiagnostics";
import { KotobaAtePlay } from "@/games/kotoba-ate/ui/KotobaAtePlay";
import type { ProblemId } from "@/games/problem-id";

type PlayableKotobaAteProps = {
  difficulty: KotobaAteDifficulty;
  problemId: ProblemId;
};

function createPlayRecord(
  completed: CompletedGamePlay<
    KotobaAteDifficulty,
    KotobaAteProblemIdentity,
    KotobaAteResult
  >,
) {
  return createKotobaAtePlayRecord({
    ...completed,
    targetGuessCount: completed.result.targetGuessCount,
  });
}

export function PlayableKotobaAte({
  difficulty,
  problemId,
}: PlayableKotobaAteProps) {
  const requestedProblem = useRequestedProblem(
    selectKotobaAteProblemById,
    difficulty,
    problemId,
  );
  const play = useKotobaAtePlay(
    difficulty,
    requestedProblem,
    undefined,
    problemId,
  );
  const { screenProps, diagnostics } = usePlayableGame({
    game: kotobaAteCatalogEntry,
    play,
    playRecordDefinition: kotobaAtePlayRecordDefinition,
    createPlayRecord,
    createPlayAttemptProgress: createKotobaAtePlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createKotobaAteDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <KotobaAtePlay
        {...screenProps}
        openedKana={play.openedKana}
        markedWords={play.markedWords}
        draft={play.draft}
        exhausted={play.exhausted}
        answerSpelling={play.answerSpelling}
        operation={play.operation}
        latestSubmissionId={play.latestSubmissionId}
        waitingForDictionary={play.waitingForDictionary}
        draftReplaceable={play.draftReplaceable}
        selectedRowKana={play.selectedRowKana}
        onSelectRow={play.selectRow}
        onPrepareForKana={play.draftInput.prepareForKana}
        onPlaceKana={play.draftInput.placeKana}
        onEraseKana={play.draftInput.eraseKana}
        onChangeKanaForm={play.draftInput.changeKanaForm}
        onChooseSlot={play.draftInput.chooseSlot}
        onSubmitDraft={play.draftInput.submitDraft}
        onSubmitUnfinishedDraft={play.draftInput.rejectUnfinishedDraft}
        onReplyShown={play.draftInput.completeReply}
      />
      {diagnostics.snapshot && (
        <KotobaAteDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}

export const _private = { createPlayRecord };
