import {
  type RecordedGameResultProps,
  useRecordedGameResult,
} from "@/app/game-integration/recorded-game-result";
import { createHitofudePuzzleDiagnosticSnapshot } from "@/games/hitofude-puzzle/diagnostics";
import type { HitofudePuzzleDifficulty } from "@/games/hitofude-puzzle/difficulty";
import type { HitofudePuzzleResult } from "@/games/hitofude-puzzle/play/use-hitofude-puzzle-play";
import type { HitofudePuzzleProblemIdentity } from "@/games/hitofude-puzzle/problem/problem";
import { restoreHitofudePuzzleProblem } from "@/games/hitofude-puzzle/problem-selection";
import { HitofudePuzzleDiagnostics } from "@/games/hitofude-puzzle/ui/HitofudePuzzleDiagnostics";
import { HitofudePuzzleResultScreen } from "@/games/hitofude-puzzle/ui/result/HitofudePuzzleResultScreen";

type RecordedHitofudePuzzleResultProps = RecordedGameResultProps<
  HitofudePuzzleDifficulty,
  HitofudePuzzleProblemIdentity,
  HitofudePuzzleResult
>;

export function RecordedHitofudePuzzleResult(
  props: RecordedHitofudePuzzleResultProps,
) {
  const { screenProps, diagnostics } = useRecordedGameResult(
    props,
    function createDiagnosticSnapshot(buildRevision) {
      // 検証情報を作る探索には盤面が必要なので、問題集から復元する。
      const pooled = restoreHitofudePuzzleProblem(props.problemIdentity);
      return pooled
        ? createHitofudePuzzleDiagnosticSnapshot({
            difficulty: props.difficulty,
            problemIdentity: props.problemIdentity,
            problem: pooled.problem,
            buildRevision,
          })
        : null;
    },
  );

  return (
    <>
      <HitofudePuzzleResultScreen {...screenProps} />
      {diagnostics.snapshot && (
        <HitofudePuzzleDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
