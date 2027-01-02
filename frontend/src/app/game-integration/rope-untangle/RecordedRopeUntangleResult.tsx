import {
  type RecordedGameResultProps,
  useRecordedGameResult,
} from "@/app/game-integration/recorded-game-result";
import { createRopeUntangleDiagnosticSnapshot } from "@/games/rope-untangle/diagnostics";
import type { RopeUntangleDifficulty } from "@/games/rope-untangle/difficulty";
import type { RopeUntangleResult } from "@/games/rope-untangle/play/use-rope-untangle-play";
import type { RopeUntangleProblemIdentity } from "@/games/rope-untangle/problem/problem";
import { RopeUntangleDiagnostics } from "@/games/rope-untangle/ui/RopeUntangleDiagnostics";
import { RopeUntangleResultScreen } from "@/games/rope-untangle/ui/result/RopeUntangleResultScreen";

type RecordedRopeUntangleResultProps = RecordedGameResultProps<
  RopeUntangleDifficulty,
  RopeUntangleProblemIdentity,
  RopeUntangleResult
>;

export function RecordedRopeUntangleResult(
  props: RecordedRopeUntangleResultProps,
) {
  const { screenProps, diagnostics } = useRecordedGameResult(
    props,
    function createDiagnosticSnapshot(buildRevision) {
      return createRopeUntangleDiagnosticSnapshot({
        difficulty: props.difficulty,
        problemIdentity: props.problemIdentity,
        buildRevision,
      });
    },
  );

  return (
    <>
      <RopeUntangleResultScreen {...screenProps} />
      {diagnostics.snapshot && (
        <RopeUntangleDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
