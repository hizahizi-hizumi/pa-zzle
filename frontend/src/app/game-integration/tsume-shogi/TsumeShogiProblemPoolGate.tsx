import type { ReactNode } from "react";
import { ProblemPoolLoadingNotice } from "@/app/game-integration/tsume-shogi/TsumeShogiProblemPoolGate/ProblemPoolLoadingNotice";
import { tsumeShogiCatalogEntry } from "@/app/game-integration/tsume-shogi/tsume-shogi-catalog-entry";
import { PlayUnavailableNotice } from "@/components/PlayUnavailableNotice";
import { useTsumeShogiProblemPool } from "@/games/tsume-shogi/play/use-tsume-shogi-problem-pool";
import { canReloadPage } from "@/lib/page-reload";

type TsumeShogiProblemPoolGateProps = { children: ReactNode };

export function TsumeShogiProblemPoolGate({
  children,
}: TsumeShogiProblemPoolGateProps) {
  const { status, load } = useTsumeShogiProblemPool();

  async function reloadProblemPool() {
    const { href } = window.location;
    if (
      (await load()) === "failed" &&
      // アプリの更新で古い問題集が無くなったときとログインが切れたときは、ページごと読み込み直すと直る。
      (await canReloadPage()) &&
      window.location.href === href
    ) {
      window.location.reload();
    }
  }

  if (status === "failed") {
    return (
      <PlayUnavailableNotice
        title="問題を読み込めませんでした"
        onReload={reloadProblemPool}
        backTo={tsumeShogiCatalogEntry.homePath}
      />
    );
  }
  if (status === "loading") return <ProblemPoolLoadingNotice />;
  return children;
}
