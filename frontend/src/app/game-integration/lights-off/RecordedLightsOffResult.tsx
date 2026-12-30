import {
  type RecordedGameResultProps,
  useRecordedGameResult,
} from "@/app/game-integration/recorded-game-result";
import { createLightsOffDiagnosticSnapshot } from "@/games/lights-off/diagnostics";
import type { LightsOffDifficulty } from "@/games/lights-off/difficulty";
import type { LightsOffResult } from "@/games/lights-off/play/use-lights-off-play";
import type { LightsOffProblemIdentity } from "@/games/lights-off/problem/problem";
import { LightsOffDiagnostics } from "@/games/lights-off/ui/LightsOffDiagnostics";
import { LightsOffResultScreen } from "@/games/lights-off/ui/result/LightsOffResultScreen";

type RecordedLightsOffResultProps = RecordedGameResultProps<
  LightsOffDifficulty,
  LightsOffProblemIdentity,
  LightsOffResult
>;

export function RecordedLightsOffResult(props: RecordedLightsOffResultProps) {
  const { screenProps, diagnostics } = useRecordedGameResult(
    props,
    function createDiagnosticSnapshot(buildRevision) {
      return createLightsOffDiagnosticSnapshot({
        difficulty: props.difficulty,
        problemIdentity: props.problemIdentity,
        buildRevision,
      });
    },
  );

  return (
    <>
      <LightsOffResultScreen {...screenProps} />
      {diagnostics.snapshot && (
        <LightsOffDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
