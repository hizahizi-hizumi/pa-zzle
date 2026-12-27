import "@/features/error-reports/running-error-reporter";

import { routes } from "@generouted/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";
import "@/index.css";
import { gameCatalog } from "@/app/game-integration/game-catalog";
import { findResultProblemId } from "@/app/game-integration/result-problem";
import { createAppRouter } from "@/app/navigation/app-router";
import { followHomeOrigin } from "@/app/navigation/home-origin";
import { RandomProblemUnavailableDialog } from "@/app/RandomProblemUnavailableDialog";
import {
  gameFrameEnterCarrier,
  gameFrameLeaveCarrier,
} from "@/app/shell/game-frame-transit";
import { PortraitNotice } from "@/app/shell/PortraitNotice";
import { installScreenTransitions } from "@/app/shell/screen-transitions";
import {
  zukanPieceEnterCarrier,
  zukanPieceHomeCarrier,
  zukanPieceReturnCarrier,
  zukanPieceSettleCarrier,
  zukanPieceStowCarrier,
} from "@/app/shell/zukan-piece-transit";
import { UnreadablePlayDialog } from "@/app/UnreadablePlayDialog";
import { errorReporter } from "@/features/error-reports/running-error-reporter";
import { startRecordSync } from "@/features/records/sync/record-sync";
import { GameCatalogProvider } from "@/features/settings/GameCatalogContext";
import { startAppLaunch } from "@/lib/app-launch";
import { defineSoundEffect } from "@/lib/audio/sound-effects";

const root = document.getElementById("root");
if (!root) {
  throw new Error("#root element not found");
}

// 書体は使われたときに読まれるため、初回表示で使わなかったウェイトは遷移先で遅れて
// 差し替わる。切り出した UI 書体は起動時にすべて読み込みを開始する。後続の Fontsource は
// 全文字分あり、まとめて読むと重いため、使われたときに読ませる。
for (const fontFace of document.fonts) {
  if (
    unquoteFontFamily(fontFace.family) === __PA_ZZLE_UI_FONT_SUBSET_FAMILY__
  ) {
    void fontFace.load();
  }
}

// CSS 由来の FontFace の family は、ブラウザによって引用符付きで返る。
function unquoteFontFamily(family: string): string {
  return family.replace(/^"(.*)"$/, "$1");
}

// 同梱する効果音は、各画面が import する音声ファイルと同じ URL になり、同じ音として読み込む。
const bundledSoundEffects = Object.values(
  import.meta.glob<string>("./**/*.flac", { eager: true, import: "default" }),
).map(defineSoundEffect);

startAppLaunch({
  showTitle: window.location.pathname === "/",
  allSounds: bundledSoundEffects,
});

// 遷移の `flushSync` を使えるよう、generouted の `<Routes />` ではなく react-router/dom の `RouterProvider` で描く。
const router = createAppRouter(routes, findResultProblemId);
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
      <RouterProvider
        router={router}
        onError={(error) => {
          // onError を渡すと、React Router は例外をコンソールに出さなくなる。
          console.error(
            "React Router caught the following error during render",
            error,
          );
          errorReporter.report("render", error);
        }}
      />
      <RandomProblemUnavailableDialog />
      <PortraitNotice />
      <UnreadablePlayDialog />
    </GameCatalogProvider>
  </StrictMode>,
);

startRecordSync();
