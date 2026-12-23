import {
  type RecordedGameResultProps,
  useRecordedGameResult,
} from "@/app/game-integration/recorded-game-result";
import { createShikakuDiagnosticSnapshot } from "@/games/shikaku/diagnostics";
import type { ShikakuDifficulty } from "@/games/shikaku/difficulty";
import type { ShikakuResult } from "@/games/shikaku/play/use-shikaku-play";
import type { ShikakuProblemIdentity } from "@/games/shikaku/problem/problem";
import { ShikakuResultScreen } from "@/games/shikaku/ui/result/ShikakuResultScreen";
import { ShikakuDiagnostics } from "@/games/shikaku/ui/ShikakuDiagnostics";

type RecordedShikakuResultProps = RecordedGameResultProps<
  ShikakuDifficulty,
  ShikakuProblemIdentity,
  ShikakuResult
>;

export function RecordedShikakuResult(props: RecordedShikakuResultProps) {
  const { screenProps, diagnostics } = useRecordedGameResult(
    props,
    function createDiagnosticSnapshot(buildRevision) {
      return createShikakuDiagnosticSnapshot({
        difficulty: props.difficulty,
        problemIdentity: props.problemIdentity,
        buildRevision,
      });
    },
  );

  return (
    <>
      <ShikakuResultScreen {...screenProps} />
      {diagnostics.snapshot && (
        <ShikakuDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
