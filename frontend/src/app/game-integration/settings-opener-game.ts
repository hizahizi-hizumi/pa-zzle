import { useSearchParams } from "react-router";
import { findGameCatalogEntry } from "@/app/game-integration/game-catalog";
import type { GameCatalogEntry } from "@/app/game-integration/game-catalog-entry";
import { SETTINGS_GAME_PARAM } from "@/app/navigation/settings-navigation";

export function useSettingsOpenerGame(): GameCatalogEntry | undefined {
  const [searchParams] = useSearchParams();
  const gameId = searchParams.get(SETTINGS_GAME_PARAM);
  return gameId === null ? undefined : findGameCatalogEntry(gameId);
}
