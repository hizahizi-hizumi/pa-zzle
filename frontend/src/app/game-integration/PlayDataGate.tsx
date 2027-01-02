import type { ReactNode } from "react";
import type { GameCatalogEntry } from "@/app/game-integration/game-catalog-entry";
import { PlayDataLoadingNotice } from "@/app/game-integration/PlayDataGate/PlayDataLoadingNotice";
import {
  type LoadablePlayData,
  usePlayDataLoading,
} from "@/app/game-integration/use-play-data-loading";
import { PlayUnavailableNotice } from "@/components/PlayUnavailableNotice";
import { canReloadPage } from "@/lib/page-reload";

type PlayDataGateProps = {
  game: Pick<GameCatalogEntry, "id" | "homePath">;
  data: LoadablePlayData;
  children: ReactNode;
};

export function PlayDataGate({ game, data, children }: PlayDataGateProps) {
  const { status, load } = usePlayDataLoading(data);

  async function reloadPlayData() {
    const { href } = window.location;
    if (
      (await load()) === "failed" &&
      // アプリの更新で古いデータが無くなったときとログインが切れたときは、ページごと読み込み直すと直る。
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
        onReload={reloadPlayData}
        backTo={game.homePath}
      />
    );
  }
  if (status === "loading") return <PlayDataLoadingNotice gameId={game.id} />;
  return children;
}
