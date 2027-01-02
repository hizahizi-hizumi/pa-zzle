import {
  type RecordedGameResultProps,
  useRecordedGameResult,
} from "@/app/game-integration/recorded-game-result";
import { createWadoKaichinDiagnosticSnapshot } from "@/games/wado-kaichin/diagnostics";
import type { WadoKaichinDifficulty } from "@/games/wado-kaichin/difficulty";
import type { WadoKaichinResult } from "@/games/wado-kaichin/play/use-wado-kaichin-play";
import type { WadoKaichinProblemIdentity } from "@/games/wado-kaichin/problem/problem";
import { WadoKaichinResultScreen } from "@/games/wado-kaichin/ui/result/WadoKaichinResultScreen";
import { WadoKaichinDiagnostics } from "@/games/wado-kaichin/ui/WadoKaichinDiagnostics";

type RecordedWadoKaichinResultProps = RecordedGameResultProps<
  WadoKaichinDifficulty,
  WadoKaichinProblemIdentity,
  WadoKaichinResult
>;

export function RecordedWadoKaichinResult(
  props: RecordedWadoKaichinResultProps,
) {
  const { screenProps, diagnostics } = useRecordedGameResult(
    props,
    function createDiagnosticSnapshot(buildRevision) {
      return createWadoKaichinDiagnosticSnapshot({
        difficulty: props.difficulty,
        problemIdentity: props.problemIdentity,
        buildRevision,
      });
    },
  );

  return (
    <>
      <WadoKaichinResultScreen {...screenProps} />
      {diagnostics.snapshot && (
        <WadoKaichinDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
