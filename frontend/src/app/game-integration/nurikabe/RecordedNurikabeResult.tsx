import {
  type RecordedGameResultProps,
  useRecordedGameResult,
} from "@/app/game-integration/recorded-game-result";
import { createNurikabeDiagnosticSnapshot } from "@/games/nurikabe/diagnostics";
import type { NurikabeDifficulty } from "@/games/nurikabe/difficulty";
import type { NurikabeResult } from "@/games/nurikabe/play/use-nurikabe-play";
import type { NurikabeProblemIdentity } from "@/games/nurikabe/problem/problem";
import { NurikabeDiagnostics } from "@/games/nurikabe/ui/NurikabeDiagnostics";
import { NurikabeResultScreen } from "@/games/nurikabe/ui/result/NurikabeResultScreen";

type RecordedNurikabeResultProps = RecordedGameResultProps<
  NurikabeDifficulty,
  NurikabeProblemIdentity,
  NurikabeResult
>;

export function RecordedNurikabeResult(props: RecordedNurikabeResultProps) {
  const { screenProps, diagnostics } = useRecordedGameResult(
    props,
    function createDiagnosticSnapshot(buildRevision) {
      return createNurikabeDiagnosticSnapshot({
        difficulty: props.difficulty,
        problemIdentity: props.problemIdentity,
        buildRevision,
      });
    },
  );

  return (
    <>
      <NurikabeResultScreen {...screenProps} />
      {diagnostics.snapshot && (
        <NurikabeDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
