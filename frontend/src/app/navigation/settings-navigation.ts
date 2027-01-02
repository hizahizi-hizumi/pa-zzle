import { openedFromScreenState } from "@/app/navigation/previous-screen";
import type { SettingsPanel } from "@/features/settings/settings-panel";
import type { Path } from "@/router";

type AppLocation = { pathname: Path; search: string };

const panelPaths: Record<SettingsPanel, Path> = {
  order: "/settings/order",
  random: "/settings/random",
  sound: "/settings/sound",
  "home-screen": "/settings/home-screen",
  about: "/about",
};

export const SETTINGS_GAME_PARAM = "game";

function createGameSearch(gameId: string | null): string {
  return gameId === null
    ? ""
    : `?${new URLSearchParams({ [SETTINGS_GAME_PARAM]: gameId })}`;
}

export function createSettingsLocation(gameId: string | null): AppLocation {
  return { pathname: "/settings", search: createGameSearch(gameId) };
}

export function openSettingsPanel(
  navigate: (to: AppLocation, options: { state: unknown }) => void,
  panel: SettingsPanel,
  initialRandomTargetGameId: string | null,
): void {
  navigate(
    {
      pathname: panelPaths[panel],
      search:
        panel === "random" ? createGameSearch(initialRandomTargetGameId) : "",
    },
    { state: openedFromScreenState },
  );
}
