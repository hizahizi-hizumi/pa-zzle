import {
  type RecordedGameResultProps,
  useRecordedGameResult,
} from "@/app/game-integration/recorded-game-result";
import { createLightUpDiagnosticSnapshot } from "@/games/light-up/diagnostics";
import type { LightUpDifficulty } from "@/games/light-up/difficulty";
import type { LightUpResult } from "@/games/light-up/play/use-light-up-play";
import type { LightUpProblemIdentity } from "@/games/light-up/problem/problem";
import { LightUpDiagnostics } from "@/games/light-up/ui/LightUpDiagnostics";
import { LightUpResultScreen } from "@/games/light-up/ui/result/LightUpResultScreen";

type RecordedLightUpResultProps = RecordedGameResultProps<
  LightUpDifficulty,
  LightUpProblemIdentity,
  LightUpResult
>;

export function RecordedLightUpResult(props: RecordedLightUpResultProps) {
  const { screenProps, diagnostics } = useRecordedGameResult(
    props,
    function createDiagnosticSnapshot(buildRevision) {
      return createLightUpDiagnosticSnapshot({
        difficulty: props.difficulty,
        problemIdentity: props.problemIdentity,
        buildRevision,
      });
    },
  );

  return (
    <>
      <LightUpResultScreen {...screenProps} />
      {diagnostics.snapshot && (
        <LightUpDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
