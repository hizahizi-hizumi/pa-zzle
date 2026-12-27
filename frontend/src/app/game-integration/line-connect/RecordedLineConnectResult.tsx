import {
  type RecordedGameResultProps,
  useRecordedGameResult,
} from "@/app/game-integration/recorded-game-result";
import { createLineConnectDiagnosticSnapshot } from "@/games/line-connect/diagnostics";
import type { LineConnectDifficulty } from "@/games/line-connect/difficulty";
import type { LineConnectResult } from "@/games/line-connect/play/use-line-connect-play";
import type { LineConnectProblemIdentity } from "@/games/line-connect/problem/problem";
import { LineConnectDiagnostics } from "@/games/line-connect/ui/LineConnectDiagnostics";
import { LineConnectResultScreen } from "@/games/line-connect/ui/result/LineConnectResultScreen";

type RecordedLineConnectResultProps = RecordedGameResultProps<
  LineConnectDifficulty,
  LineConnectProblemIdentity,
  LineConnectResult
>;

export function RecordedLineConnectResult(
  props: RecordedLineConnectResultProps,
) {
  const { screenProps, diagnostics } = useRecordedGameResult(
    props,
    function createDiagnosticSnapshot(buildRevision) {
      return createLineConnectDiagnosticSnapshot({
        difficulty: props.difficulty,
        problemIdentity: props.problemIdentity,
        buildRevision,
      });
    },
  );

  return (
    <>
      <LineConnectResultScreen {...screenProps} />
      {diagnostics.snapshot && (
        <LineConnectDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
