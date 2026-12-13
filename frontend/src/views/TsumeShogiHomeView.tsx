import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import { tsumeShogiCatalogEntry } from "@/app/game-integration/tsume-shogi/tsume-shogi-catalog-entry";
import { usePreloadTsumeShogiProblemPool } from "@/games/tsume-shogi/play/use-tsume-shogi-problem-pool";

export function TsumeShogiHomeView() {
  const { screenProps } = useGameHome(tsumeShogiCatalogEntry);
  // レベルを選んでからプレイ画面が問題集を待つ時間を縮める。
  usePreloadTsumeShogiProblemPool();

  return <GameHomeScreen {...screenProps} />;
}
