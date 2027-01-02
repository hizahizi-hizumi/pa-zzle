import {
  type RecordedGameResultProps,
  useRecordedGameResult,
} from "@/app/game-integration/recorded-game-result";
import { createMatchstickDiagnosticSnapshot } from "@/games/matchstick/diagnostics";
import type { MatchstickDifficulty } from "@/games/matchstick/difficulty";
import type { MatchstickResult } from "@/games/matchstick/play/use-matchstick-play";
import type { MatchstickProblemIdentity } from "@/games/matchstick/problem/problem";
import { MatchstickDiagnostics } from "@/games/matchstick/ui/MatchstickDiagnostics";
import { MatchstickResultScreen } from "@/games/matchstick/ui/result/MatchstickResultScreen";

type RecordedMatchstickResultProps = RecordedGameResultProps<
  MatchstickDifficulty,
  MatchstickProblemIdentity,
  MatchstickResult
>;

export function RecordedMatchstickResult(props: RecordedMatchstickResultProps) {
  const { screenProps, diagnostics } = useRecordedGameResult(
    props,
    function createDiagnosticSnapshot(buildRevision) {
      return createMatchstickDiagnosticSnapshot({
        difficulty: props.difficulty,
        problemIdentity: props.problemIdentity,
        buildRevision,
      });
    },
  );

  return (
    <>
      <MatchstickResultScreen {...screenProps} />
      {diagnostics.snapshot && (
        <MatchstickDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
