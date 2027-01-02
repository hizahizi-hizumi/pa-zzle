import {
  type RecordedGameResultProps,
  useRecordedGameResult,
} from "@/app/game-integration/recorded-game-result";
import { createPipePuzzleDiagnosticSnapshot } from "@/games/pipe-puzzle/diagnostics";
import type { PipePuzzleDifficulty } from "@/games/pipe-puzzle/difficulty";
import type { PipePuzzleResult } from "@/games/pipe-puzzle/play/use-pipe-puzzle-play";
import type { PipePuzzleProblemIdentity } from "@/games/pipe-puzzle/problem/problem";
import { PipePuzzleDiagnostics } from "@/games/pipe-puzzle/ui/PipePuzzleDiagnostics";
import { PipePuzzleResultScreen } from "@/games/pipe-puzzle/ui/result/PipePuzzleResultScreen";

type RecordedPipePuzzleResultProps = RecordedGameResultProps<
  PipePuzzleDifficulty,
  PipePuzzleProblemIdentity,
  PipePuzzleResult
>;

export function RecordedPipePuzzleResult(props: RecordedPipePuzzleResultProps) {
  const { screenProps, diagnostics } = useRecordedGameResult(
    props,
    function createDiagnosticSnapshot(buildRevision) {
      return createPipePuzzleDiagnosticSnapshot({
        difficulty: props.difficulty,
        problemIdentity: props.problemIdentity,
        buildRevision,
      });
    },
  );

  return (
    <>
      <PipePuzzleResultScreen {...screenProps} />
      {diagnostics.snapshot && (
        <PipePuzzleDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
