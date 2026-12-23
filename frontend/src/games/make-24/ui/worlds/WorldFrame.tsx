import type { ComponentProps, CSSProperties, ReactNode, Ref } from "react";

import { GamePlayFrame } from "@/components/GamePlayFrame";
import { MAKE_24_DISPLAY_NAME } from "@/games/make-24/display-name";
import { isLastMake24CardLeft } from "@/games/make-24/puzzle/rules";
import { Make24UndoPad } from "@/games/make-24/ui/board/Make24UndoPad";
import type { Make24Play } from "@/games/make-24/ui/Make24Play";
import type { Make24World } from "@/games/make-24/ui/worlds/world-contract";
import { cn } from "@/lib/utils";

type WorldFrameProps = {
  ground: Make24World["ground"];
  backdrop?: ReactNode;
  play: ComponentProps<typeof Make24Play>;
  ref?: Ref<HTMLElement>;
  children: ReactNode;
};

/** 暗い地でも待ったのボタンが沈まないよう、ボタンの色だけは明るい配色のままにする。 */
const lightButtonStyle = {
  "--background": "oklch(1 0 0)",
  "--foreground": "oklch(0.145 0 0)",
  "--accent": "oklch(0.97 0 0)",
  "--accent-foreground": "oklch(0.205 0 0)",
  "--border": "oklch(0.922 0 0)",
} as CSSProperties;

function renderNoResult() {
  return null;
}

/** 見出し・メニュー・待ったは本番のまま、地と盤面だけを世界に任せる。 */
export function WorldFrame({
  ground: { color, bottomColor, tone },
  backdrop,
  play,
  ref,
  children,
}: WorldFrameProps) {
  const groundStyle = {
    backgroundColor: color,
    "--browser-bottom-paint": bottomColor ?? color,
  } as CSSProperties;
  return (
    <div className={cn("contents text-foreground", tone === "dark" && "dark")}>
      <GamePlayFrame
        ref={ref}
        progress={play.progress}
        result={play.result}
        title={MAKE_24_DISPLAY_NAME}
        background={
          <div
            className="relative size-full overflow-hidden"
            style={groundStyle}
          >
            {backdrop}
          </div>
        }
        metrics={[{ type: "elapsed-time", elapsedMs: play.elapsedMs }]}
        canRestart={play.canRestart}
        onRestart={play.onRestart}
        onReplay={play.onReplay}
        onStartNewProblem={play.onStartNewProblem}
        onOpenGameHome={play.onOpenGameHome}
        onBackToAppHome={play.onBackToAppHome}
        onOpenHowToPlay={play.onOpenHowToPlay}
        onOpenDiagnostics={play.onOpenDiagnostics}
        renderSettingsDialog={play.renderSettingsDialog}
        renderResultScreen={renderNoResult}
      >
        <main className="flex min-h-0 flex-1 items-center justify-center px-4 py-2 [container-type:size]">
          {children}
        </main>
        <footer
          className="flex h-16 shrink-0 items-center justify-center px-4 pb-2 text-foreground"
          style={lightButtonStyle}
        >
          <Make24UndoPad
            canUndo={play.canUndo}
            onlyWayForward={
              play.progress === "playing" && isLastMake24CardLeft(play.cards)
            }
            operation={play.operation}
            onUndo={play.onUndo}
          />
        </footer>
      </GamePlayFrame>
    </div>
  );
}
