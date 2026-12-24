import {
  type RecordedGameResultProps,
  useRecordedGameResult,
} from "@/app/game-integration/recorded-game-result";
import { createTentsDiagnosticSnapshot } from "@/games/tents/diagnostics";
import type { TentsDifficulty } from "@/games/tents/difficulty";
import type { TentsResult } from "@/games/tents/play/use-tents-play";
import type { TentsProblemIdentity } from "@/games/tents/problem/problem";
import { TentsResultScreen } from "@/games/tents/ui/result/TentsResultScreen";
import { TentsDiagnostics } from "@/games/tents/ui/TentsDiagnostics";

type RecordedTentsResultProps = RecordedGameResultProps<
  TentsDifficulty,
  TentsProblemIdentity,
  TentsResult
>;

export function RecordedTentsResult(props: RecordedTentsResultProps) {
  const { screenProps, diagnostics } = useRecordedGameResult(
    props,
    function createDiagnosticSnapshot(buildRevision) {
      return createTentsDiagnosticSnapshot({
        difficulty: props.difficulty,
        problemIdentity: props.problemIdentity,
        buildRevision,
      });
    },
  );

  return (
    <>
      <TentsResultScreen {...screenProps} />
      {diagnostics.snapshot && (
        <TentsDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
