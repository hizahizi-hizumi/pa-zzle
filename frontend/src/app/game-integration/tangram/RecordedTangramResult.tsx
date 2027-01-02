import {
  type RecordedGameResultProps,
  useRecordedGameResult,
} from "@/app/game-integration/recorded-game-result";
import { createTangramDiagnosticSnapshot } from "@/games/tangram/diagnostics";
import type { TangramDifficulty } from "@/games/tangram/difficulty";
import type { TangramResult } from "@/games/tangram/play/use-tangram-play";
import type { TangramProblemIdentity } from "@/games/tangram/problem/problem";
import { TangramResultScreen } from "@/games/tangram/ui/result/TangramResultScreen";
import { TangramDiagnostics } from "@/games/tangram/ui/TangramDiagnostics";

type RecordedTangramResultProps = RecordedGameResultProps<
  TangramDifficulty,
  TangramProblemIdentity,
  TangramResult
>;

export function RecordedTangramResult(props: RecordedTangramResultProps) {
  const { screenProps, diagnostics } = useRecordedGameResult(
    props,
    function createDiagnosticSnapshot(buildRevision) {
      return createTangramDiagnosticSnapshot({
        difficulty: props.difficulty,
        problemIdentity: props.problemIdentity,
        buildRevision,
      });
    },
  );

  return (
    <>
      <TangramResultScreen {...screenProps} />
      {diagnostics.snapshot && (
        <TangramDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
