import { findGameProblemDifficulty } from "@/app/game-integration/game-catalog-entry";
import { PlayableTsumeShogi } from "@/app/game-integration/tsume-shogi/PlayableTsumeShogi";
import { tsumeShogiCatalogEntry } from "@/app/game-integration/tsume-shogi/tsume-shogi-catalog-entry";
import { PlayUnavailableNotice } from "@/components/PlayUnavailableNotice";
import { useTsumeShogiProblemPool } from "@/games/tsume-shogi/play/use-tsume-shogi-problem-pool";
import { canReloadPage } from "@/lib/page-reload";
import { useParams } from "@/router";
import { ProblemPoolLoadingNotice } from "@/views/TsumeShogiPlayView/ProblemPoolLoadingNotice";

export function TsumeShogiPlayView() {
  const { problemId } = useParams(tsumeShogiCatalogEntry.playPath);
  const difficulty = findGameProblemDifficulty(
    tsumeShogiCatalogEntry,
    problemId,
  );
  const { status: problemPoolStatus, load: loadProblemPool } =
    useTsumeShogiProblemPool();

  async function reloadProblemPool() {
    const { href } = window.location;
    if (
      (await loadProblemPool()) === "failed" &&
      // アプリの更新で古い問題集が無くなったときとログインが切れたときは、ページごと読み込み直すと直る。
      (await canReloadPage()) &&
      window.location.href === href
    ) {
      window.location.reload();
    }
  }

  if (problemPoolStatus === "failed") {
    return (
      <PlayUnavailableNotice
        title="問題を読み込めませんでした"
        onReload={reloadProblemPool}
        backTo={tsumeShogiCatalogEntry.homePath}
      />
    );
  }
  if (problemPoolStatus === "loading") {
    return <ProblemPoolLoadingNotice />;
  }

  if (!difficulty) {
    return (
      <PlayUnavailableNotice
        title="この問題は現在遊べません"
        backTo={tsumeShogiCatalogEntry.homePath}
      />
    );
  }
  return (
    <PlayableTsumeShogi
      key={problemId}
      difficulty={difficulty}
      problemId={problemId}
    />
  );
}
