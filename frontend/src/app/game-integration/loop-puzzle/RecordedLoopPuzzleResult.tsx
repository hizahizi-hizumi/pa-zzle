import {
  type RecordedGameResultProps,
  useRecordedGameResult,
} from "@/app/game-integration/recorded-game-result";
import { createLoopPuzzleDiagnosticSnapshot } from "@/games/loop-puzzle/diagnostics";
import type { LoopPuzzleDifficulty } from "@/games/loop-puzzle/difficulty";
import type { LoopPuzzleResult } from "@/games/loop-puzzle/play/use-loop-puzzle-play";
import type { LoopPuzzleProblemIdentity } from "@/games/loop-puzzle/problem/problem";
import { LoopPuzzleDiagnostics } from "@/games/loop-puzzle/ui/LoopPuzzleDiagnostics";
import { LoopPuzzleResultScreen } from "@/games/loop-puzzle/ui/result/LoopPuzzleResultScreen";

type RecordedLoopPuzzleResultProps = RecordedGameResultProps<
  LoopPuzzleDifficulty,
  LoopPuzzleProblemIdentity,
  LoopPuzzleResult
>;

export function RecordedLoopPuzzleResult(props: RecordedLoopPuzzleResultProps) {
  const { screenProps, diagnostics } = useRecordedGameResult(
    props,
    function createDiagnosticSnapshot(buildRevision) {
      return createLoopPuzzleDiagnosticSnapshot({
        difficulty: props.difficulty,
        problemIdentity: props.problemIdentity,
        buildRevision,
      });
    },
  );

  return (
    <>
      <LoopPuzzleResultScreen {...screenProps} />
      {diagnostics.snapshot && (
        <LoopPuzzleDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
