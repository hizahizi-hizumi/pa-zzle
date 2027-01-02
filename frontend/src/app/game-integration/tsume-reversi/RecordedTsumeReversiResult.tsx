import {
  type RecordedGameResultProps,
  useRecordedGameResult,
} from "@/app/game-integration/recorded-game-result";
import { createTsumeReversiDiagnosticSnapshot } from "@/games/tsume-reversi/diagnostics";
import type { TsumeReversiDifficulty } from "@/games/tsume-reversi/difficulty";
import type { TsumeReversiResult } from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import type { TsumeReversiProblemIdentity } from "@/games/tsume-reversi/problem/problem";
import { TsumeReversiResultScreen } from "@/games/tsume-reversi/ui/result/TsumeReversiResultScreen";
import { TsumeReversiDiagnostics } from "@/games/tsume-reversi/ui/TsumeReversiDiagnostics";

type RecordedTsumeReversiResultProps = RecordedGameResultProps<
  TsumeReversiDifficulty,
  TsumeReversiProblemIdentity,
  TsumeReversiResult
>;

export function RecordedTsumeReversiResult(
  props: RecordedTsumeReversiResultProps,
) {
  const { screenProps, diagnostics } = useRecordedGameResult(
    props,
    function createDiagnosticSnapshot(buildRevision) {
      return createTsumeReversiDiagnosticSnapshot({
        difficulty: props.difficulty,
        problemIdentity: props.problemIdentity,
        buildRevision,
      });
    },
  );

  return (
    <>
      <TsumeReversiResultScreen {...screenProps} />
      {diagnostics.snapshot && (
        <TsumeReversiDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
