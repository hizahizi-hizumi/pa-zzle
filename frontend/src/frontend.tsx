import { routes } from "@generouted/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import "@/index.css";
import { gameCatalog } from "@/app/game-integration/game-catalog";
import { followHomeOrigin } from "@/app/navigation/home-origin";
import { RandomProblemUnavailableDialog } from "@/app/RandomProblemUnavailableDialog";
import {
  gameFrameEnterCarrier,
  gameFrameLeaveCarrier,
} from "@/app/shell/game-frame-transit";
import { installScreenTransitions } from "@/app/shell/screen-transitions";
import {
  zukanPieceEnterCarrier,
  zukanPieceHomeCarrier,
  zukanPieceReturnCarrier,
  zukanPieceSettleCarrier,
  zukanPieceStowCarrier,
} from "@/app/shell/zukan-piece-transit";
import { GameCatalogProvider } from "@/features/settings/GameCatalogContext";
import { startAppLaunch } from "@/lib/app-launch";
import { defineSoundEffect } from "@/lib/audio/sound-effects";

const root = document.getElementById("root");
if (!root) {
  throw new Error("#root element not found");
}

for (const fontFace of document.fonts) {
  if (
    unquoteFontFamily(fontFace.family) === __PA_ZZLE_UI_FONT_SUBSET_FAMILY__
  ) {
    void fontFace.load();
  }
}

function unquoteFontFamily(family: string): string {
  return family.replace(/^"(.*)"$/, "$1");
}

const bundledSoundEffects = Object.values(
  import.meta.glob<string>("./**/*.flac", { eager: true, import: "default" }),
).map(defineSoundEffect);

startAppLaunch({
  showTitle: window.location.pathname === "/",
  allSounds: bundledSoundEffects,
});

const router = createBrowserRouter(routes);
followHomeOrigin(router);
installScreenTransitions(router, {
  "enter-game": gameFrameEnterCarrier,
  "leave-game": gameFrameLeaveCarrier,
  settle: zukanPieceSettleCarrier,
  return: zukanPieceReturnCarrier,
  close: zukanPieceHomeCarrier,
  "enter-piece": zukanPieceEnterCarrier,
  open: zukanPieceStowCarrier,
});

createRoot(root).render(
  <StrictMode>
    <GameCatalogProvider games={gameCatalog}>
      <RouterProvider router={router} />
      <RandomProblemUnavailableDialog />
    </GameCatalogProvider>
  </StrictMode>,
);
