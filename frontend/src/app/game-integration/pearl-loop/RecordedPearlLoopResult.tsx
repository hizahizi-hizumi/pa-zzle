import {
  type RecordedGameResultProps,
  useRecordedGameResult,
} from "@/app/game-integration/recorded-game-result";
import { createPearlLoopDiagnosticSnapshot } from "@/games/pearl-loop/diagnostics";
import type { PearlLoopDifficulty } from "@/games/pearl-loop/difficulty";
import type { PearlLoopResult } from "@/games/pearl-loop/play/use-pearl-loop-play";
import type { PearlLoopProblemIdentity } from "@/games/pearl-loop/problem/problem";
import { PearlLoopDiagnostics } from "@/games/pearl-loop/ui/PearlLoopDiagnostics";
import { PearlLoopResultScreen } from "@/games/pearl-loop/ui/result/PearlLoopResultScreen";

type RecordedPearlLoopResultProps = RecordedGameResultProps<
  PearlLoopDifficulty,
  PearlLoopProblemIdentity,
  PearlLoopResult
>;

export function RecordedPearlLoopResult(props: RecordedPearlLoopResultProps) {
  const { screenProps, diagnostics } = useRecordedGameResult(
    props,
    function createDiagnosticSnapshot(buildRevision) {
      return createPearlLoopDiagnosticSnapshot({
        difficulty: props.difficulty,
        problemIdentity: props.problemIdentity,
        buildRevision,
      });
    },
  );

  return (
    <>
      <PearlLoopResultScreen {...screenProps} />
      {diagnostics.snapshot && (
        <PearlLoopDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
