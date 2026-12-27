import {
  type RecordedGameResultProps,
  useRecordedGameResult,
} from "@/app/game-integration/recorded-game-result";
import { createMake24DiagnosticSnapshot } from "@/games/make-24/diagnostics";
import type { Make24Difficulty } from "@/games/make-24/difficulty";
import type { Make24Result } from "@/games/make-24/play/use-make-24-play";
import type { Make24ProblemIdentity } from "@/games/make-24/problem/problem";
import { Make24Diagnostics } from "@/games/make-24/ui/Make24Diagnostics";
import { Make24ResultScreen } from "@/games/make-24/ui/result/Make24ResultScreen";

type RecordedMake24ResultProps = RecordedGameResultProps<
  Make24Difficulty,
  Make24ProblemIdentity,
  Make24Result
>;

export function RecordedMake24Result(props: RecordedMake24ResultProps) {
  const { screenProps, diagnostics } = useRecordedGameResult(
    props,
    function createDiagnosticSnapshot(buildRevision) {
      return createMake24DiagnosticSnapshot({
        difficulty: props.difficulty,
        problemIdentity: props.problemIdentity,
        buildRevision,
      });
    },
  );

  return (
    <>
      <Make24ResultScreen {...screenProps} />
      {diagnostics.snapshot && (
        <Make24Diagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
