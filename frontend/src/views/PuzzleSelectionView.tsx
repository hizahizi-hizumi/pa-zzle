import { useMemo, useState, useSyncExternalStore } from "react";
import { gameCatalog } from "@/app/game-integration/game-catalog";
import type { GameCatalogEntry } from "@/app/game-integration/game-catalog-entry";
import { readHomeOriginGameId } from "@/app/navigation/home-origin";
import { useReturnedView } from "@/app/navigation/returned-view";
import { gameSelectionOrderSetting } from "@/features/settings/game-selection-order-setting";
import {
  enterApp,
  getAppLaunchTitle,
  subscribeAppLaunchTitle,
} from "@/lib/app-launch";
import { isFeatureUnreleased } from "@/lib/feature-flags";
import { AppTitleScreen } from "@/views/PuzzleSelectionView/AppTitleScreen";
import { useAppHome } from "@/views/PuzzleSelectionView/app-home";
import { GameSelectionGallery } from "@/views/PuzzleSelectionView/GameSelectionGallery";

const games = gameCatalog.map(
  ({
    id,
    name,
    searchWords,
    pictogram,
    silhouette,
    homePath,
  }: GameCatalogEntry) => ({
    id,
    name,
    searchWords,
    pictogram,
    silhouette,
    to: homePath,
    isUnreleased: isFeatureUnreleased(homePath),
  }),
);

export function PuzzleSelectionView() {
  const title = useSyncExternalStore(
    subscribeAppLaunchTitle,
    getAppLaunchTitle,
  );
  const isCovered = title.status !== "hidden";
  const [originGameId] = useState(readHomeOriginGameId);
  // 覆われている間に選んでおいたゲームは、遊ぶ人がまだ見ていない。
  const returnedGameId = useReturnedView<string | null>(() =>
    isCovered ? null : (selectedId ?? null),
  );
  const preferredOrder = useSyncExternalStore(
    gameSelectionOrderSetting.subscribe,
    gameSelectionOrderSetting.getSnapshot,
    gameSelectionOrderSetting.getSnapshot,
  );
  const hiddenIds = useSyncExternalStore(
    gameSelectionOrderSetting.subscribe,
    gameSelectionOrderSetting.getHiddenSnapshot,
    gameSelectionOrderSetting.getHiddenSnapshot,
  );
  const visibleIds = useMemo(() => {
    const orderedIds = gameSelectionOrderSetting.sortGameIds(
      gameCatalog.map(({ id }) => id),
      preferredOrder,
    );
    return gameSelectionOrderSetting.visibleGameIds(orderedIds, hiddenIds);
  }, [preferredOrder, hiddenIds]);
  const visibleCatalog = useMemo(
    () => gameCatalog.filter(({ id }) => visibleIds.includes(id)),
    [visibleIds],
  );
  const { selectedGameIndex, selectGame } = useAppHome(visibleCatalog, {
    opensCovered: isCovered,
    originGameId: originGameId ?? returnedGameId,
    fallbackGameId: visibleIds[0],
  });
  const selectedId = visibleCatalog[selectedGameIndex]?.id;
  const orderedGames = visibleIds.flatMap((id) => {
    const game = games.find((item) => item.id === id);
    return game ? [game] : [];
  });
  const orderedSelectedIndex = orderedGames.findIndex(
    ({ id }) => id === selectedId,
  );

  function selectOrderedGame(index: number) {
    const id = orderedGames[index]?.id;
    const catalogIndex = visibleCatalog.findIndex((game) => game.id === id);
    if (catalogIndex !== -1) selectGame(catalogIndex);
  }

  return (
    <>
      <GameSelectionGallery
        games={orderedGames}
        recordsTo="/records"
        selectedIndex={orderedSelectedIndex}
        onSelect={selectOrderedGame}
      />
      <AppTitleScreen title={title} games={orderedGames} onEnter={enterApp} />
    </>
  );
}
