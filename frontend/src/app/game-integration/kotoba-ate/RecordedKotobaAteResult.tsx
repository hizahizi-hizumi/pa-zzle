import {
  type RecordedGameResultProps,
  useRecordedGameResult,
} from "@/app/game-integration/recorded-game-result";
import { createKotobaAteDiagnosticSnapshot } from "@/games/kotoba-ate/diagnostics";
import type { KotobaAteDifficulty } from "@/games/kotoba-ate/difficulty";
import type { KotobaAteResult } from "@/games/kotoba-ate/play/use-kotoba-ate-play";
import type { KotobaAteProblemIdentity } from "@/games/kotoba-ate/problem/problem";
import { KotobaAteDiagnostics } from "@/games/kotoba-ate/ui/KotobaAteDiagnostics";
import { KotobaAteResultScreen } from "@/games/kotoba-ate/ui/result/KotobaAteResultScreen";

type RecordedKotobaAteResultProps = RecordedGameResultProps<
  KotobaAteDifficulty,
  KotobaAteProblemIdentity,
  KotobaAteResult
>;

export function RecordedKotobaAteResult(props: RecordedKotobaAteResultProps) {
  const { screenProps, diagnostics } = useRecordedGameResult(
    props,
    function createDiagnosticSnapshot(buildRevision) {
      return createKotobaAteDiagnosticSnapshot({
        difficulty: props.difficulty,
        problemIdentity: props.problemIdentity,
        buildRevision,
      });
    },
  );

  return (
    <>
      <KotobaAteResultScreen {...screenProps} />
      {diagnostics.snapshot && (
        <KotobaAteDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
