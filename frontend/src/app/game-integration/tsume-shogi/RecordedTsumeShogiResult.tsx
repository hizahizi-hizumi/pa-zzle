import {
  type RecordedGameResultProps,
  useRecordedGameResult,
} from "@/app/game-integration/recorded-game-result";
import { usePlayDataLoading } from "@/app/game-integration/use-play-data-loading";
import { createTsumeShogiDiagnosticSnapshot } from "@/games/tsume-shogi/diagnostics";
import type { TsumeShogiDifficulty } from "@/games/tsume-shogi/difficulty";
import type { TsumeShogiResult } from "@/games/tsume-shogi/play/use-tsume-shogi-play";
import type { TsumeShogiProblemIdentity } from "@/games/tsume-shogi/problem/problem";
import { tsumeShogiProblemPoolFile } from "@/games/tsume-shogi/problem/problem-pool";
import { restoreTsumeShogiProblem } from "@/games/tsume-shogi/problem-selection";
import { TsumeShogiResultScreen } from "@/games/tsume-shogi/ui/result/TsumeShogiResultScreen";
import { TsumeShogiDiagnostics } from "@/games/tsume-shogi/ui/TsumeShogiDiagnostics";

type RecordedTsumeShogiResultProps = RecordedGameResultProps<
  TsumeShogiDifficulty,
  TsumeShogiProblemIdentity,
  TsumeShogiResult
>;

export function RecordedTsumeShogiResult(props: RecordedTsumeShogiResultProps) {
  // 結果は記録だけで描ける。検証情報は問題集の位置と局面を要るので、問題集の本体を読み込んでから問題を探して作る。
  const { status: problemPoolStatus } = usePlayDataLoading(
    tsumeShogiProblemPoolFile,
  );
  const { screenProps, diagnostics } = useRecordedGameResult(
    props,
    function createDiagnosticSnapshot(buildRevision) {
      if (problemPoolStatus !== "loaded") return null;
      const pooled = restoreTsumeShogiProblem(props.problemIdentity);
      return pooled
        ? createTsumeShogiDiagnosticSnapshot({
            difficulty: props.difficulty,
            problemIdentity: props.problemIdentity,
            poolReference: pooled.poolReference,
            problem: pooled.problem,
            buildRevision,
          })
        : null;
    },
  );

  return (
    <>
      <TsumeShogiResultScreen {...screenProps} />
      {diagnostics.snapshot && (
        <TsumeShogiDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
