import type { ProblemId } from "@pa-zzle/shared/problem-id";
import {
  type CompletedGamePlay,
  usePlayableGame,
} from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { wadoKaichinCatalogEntry } from "@/app/game-integration/wado-kaichin/wado-kaichin-catalog-entry";
import { createWadoKaichinDiagnosticSnapshot } from "@/games/wado-kaichin/diagnostics";
import type { WadoKaichinDifficulty } from "@/games/wado-kaichin/difficulty";
import {
  useWadoKaichinPlay,
  type WadoKaichinResult,
} from "@/games/wado-kaichin/play/use-wado-kaichin-play";
import { createWadoKaichinPlayAttemptProgress } from "@/games/wado-kaichin/play-attempt";
import {
  createWadoKaichinPlayRecord,
  wadoKaichinPlayRecordDefinition,
} from "@/games/wado-kaichin/play-record";
import { wadoKaichinDictionaryFile } from "@/games/wado-kaichin/problem/dictionary-file";
import type { WadoKaichinProblemIdentity } from "@/games/wado-kaichin/problem/problem";
import { selectWadoKaichinProblemById } from "@/games/wado-kaichin/problem-selection";
import { WadoKaichinDiagnostics } from "@/games/wado-kaichin/ui/WadoKaichinDiagnostics";
import { WadoKaichinPlay } from "@/games/wado-kaichin/ui/WadoKaichinPlay";

type PlayableWadoKaichinProps = {
  difficulty: WadoKaichinDifficulty;
  problemId: ProblemId;
};

function createPlayRecord(
  completed: CompletedGamePlay<
    WadoKaichinDifficulty,
    WadoKaichinProblemIdentity,
    WadoKaichinResult
  >,
) {
  return createWadoKaichinPlayRecord({
    ...completed,
    workload: completed.result.workload,
  });
}

export function PlayableWadoKaichin({
  difficulty,
  problemId,
}: PlayableWadoKaichinProps) {
  const requestedProblem = useRequestedProblem(
    selectWadoKaichinProblemById,
    difficulty,
    problemId,
  );
  const play = useWadoKaichinPlay(
    difficulty,
    requestedProblem,
    problemId,
    wadoKaichinDictionaryFile.get(),
  );
  const { screenProps, diagnostics } = usePlayableGame({
    game: wadoKaichinCatalogEntry,
    play,
    playRecordDefinition: wadoKaichinPlayRecordDefinition,
    createPlayRecord,
    createPlayAttemptProgress: createWadoKaichinPlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createWadoKaichinDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <WadoKaichinPlay
        {...screenProps}
        surroundings={play.session.problem.surroundings}
        center={play.session.puzzleState.center}
        matchedPlaces={play.matchedPlaces}
        operation={play.operation}
        draft={play.draft}
        candidates={play.candidates}
        onPressKana={play.addKana}
        onTypeRomaji={play.typeRomaji}
        onChangeKanaForm={play.changeKanaForm}
        onEraseKana={play.eraseKana}
        onPlaceKanji={play.placeKanji}
      />
      {diagnostics.snapshot && (
        <WadoKaichinDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}

export const _private = { createPlayRecord };
