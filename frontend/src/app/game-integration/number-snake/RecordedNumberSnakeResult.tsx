import {
  type RecordedGameResultProps,
  useRecordedGameResult,
} from "@/app/game-integration/recorded-game-result";
import { createNumberSnakeDiagnosticSnapshot } from "@/games/number-snake/diagnostics";
import type { NumberSnakeDifficulty } from "@/games/number-snake/difficulty";
import type { NumberSnakeResult } from "@/games/number-snake/play/use-number-snake-play";
import type { NumberSnakeProblemIdentity } from "@/games/number-snake/problem/problem";
import { NumberSnakeDiagnostics } from "@/games/number-snake/ui/NumberSnakeDiagnostics";
import { NumberSnakeResultScreen } from "@/games/number-snake/ui/result/NumberSnakeResultScreen";

type RecordedNumberSnakeResultProps = RecordedGameResultProps<
  NumberSnakeDifficulty,
  NumberSnakeProblemIdentity,
  NumberSnakeResult
>;

export function RecordedNumberSnakeResult(
  props: RecordedNumberSnakeResultProps,
) {
  const { screenProps, diagnostics } = useRecordedGameResult(
    props,
    function createDiagnosticSnapshot(buildRevision) {
      return createNumberSnakeDiagnosticSnapshot({
        difficulty: props.difficulty,
        problemIdentity: props.problemIdentity,
        buildRevision,
      });
    },
  );

  return (
    <>
      <NumberSnakeResultScreen {...screenProps} />
      {diagnostics.snapshot && (
        <NumberSnakeDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
