import {
  type RecordedGameResultProps,
  useRecordedGameResult,
} from "@/app/game-integration/recorded-game-result";
import { createNumberPyramidDiagnosticSnapshot } from "@/games/number-pyramid/diagnostics";
import type { NumberPyramidDifficulty } from "@/games/number-pyramid/difficulty";
import type { NumberPyramidResult } from "@/games/number-pyramid/play/use-number-pyramid-play";
import type { NumberPyramidProblemIdentity } from "@/games/number-pyramid/problem/problem";
import { NumberPyramidDiagnostics } from "@/games/number-pyramid/ui/NumberPyramidDiagnostics";
import { NumberPyramidResultScreen } from "@/games/number-pyramid/ui/result/NumberPyramidResultScreen";

type RecordedNumberPyramidResultProps = RecordedGameResultProps<
  NumberPyramidDifficulty,
  NumberPyramidProblemIdentity,
  NumberPyramidResult
>;

export function RecordedNumberPyramidResult(
  props: RecordedNumberPyramidResultProps,
) {
  const { screenProps, diagnostics } = useRecordedGameResult(
    props,
    function createDiagnosticSnapshot(buildRevision) {
      return createNumberPyramidDiagnosticSnapshot({
        difficulty: props.difficulty,
        problemIdentity: props.problemIdentity,
        buildRevision,
      });
    },
  );

  return (
    <>
      <NumberPyramidResultScreen {...screenProps} />
      {diagnostics.snapshot && (
        <NumberPyramidDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
