import {
  type RecordedGameResultProps,
  useRecordedGameResult,
} from "@/app/game-integration/recorded-game-result";
import { createPackingPuzzleDiagnosticSnapshot } from "@/games/packing-puzzle/diagnostics";
import type { PackingPuzzleDifficulty } from "@/games/packing-puzzle/difficulty";
import type { PackingPuzzleResult } from "@/games/packing-puzzle/play/use-packing-puzzle-play";
import type { PackingPuzzleProblemIdentity } from "@/games/packing-puzzle/problem/problem";
import { PackingPuzzleDiagnostics } from "@/games/packing-puzzle/ui/PackingPuzzleDiagnostics";
import { PackingPuzzleResultScreen } from "@/games/packing-puzzle/ui/result/PackingPuzzleResultScreen";

type RecordedPackingPuzzleResultProps = RecordedGameResultProps<
  PackingPuzzleDifficulty,
  PackingPuzzleProblemIdentity,
  PackingPuzzleResult
>;

export function RecordedPackingPuzzleResult(
  props: RecordedPackingPuzzleResultProps,
) {
  const { screenProps, diagnostics } = useRecordedGameResult(
    props,
    function createDiagnosticSnapshot(buildRevision) {
      return createPackingPuzzleDiagnosticSnapshot({
        difficulty: props.difficulty,
        problemIdentity: props.problemIdentity,
        buildRevision,
      });
    },
  );

  return (
    <>
      <PackingPuzzleResultScreen {...screenProps} />
      {diagnostics.snapshot && (
        <PackingPuzzleDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
