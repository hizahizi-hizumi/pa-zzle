import { type ReactNode, type Ref, useState } from "react";

import { BrandIdentityHeader } from "@/components/BrandIdentityHeader";
import { BrowserBottomSurface } from "@/components/BrowserBottomSurface";
import { ClearSkipButton } from "@/components/ClearSkipButton";
import type { GameIdentity } from "@/components/game-identity";
import { PlayGroundOverlay } from "@/components/PlayGroundOverlay";
import { PlayHeader } from "@/components/PlayHeader";
import { playGroundTextClassName } from "@/components/play-ground-text";
import type { PlayHeaderMetric } from "@/components/play-header-metric";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
} from "@/games/play";
import { cn } from "@/lib/utils";

type GamePlayFrameProps<Result> = Pick<
  GamePlayScreenProps<unknown, Result>,
  | "progress"
  | "result"
  | "onReplay"
  | "onStartNewProblem"
  | "onOpenGameHome"
  | "onBackToAppHome"
  | "onOpenHowToPlay"
  | "onOpenDiagnostics"
  | "renderSettingsDialog"
> &
  Partial<RestartableGamePlayScreenProps> & {
    game: GameIdentity;
    entryAnimation?: boolean;
    metrics: readonly PlayHeaderMetric[];
    trailingAction?: ReactNode;
    renderResultScreen: (result: Result) => ReactNode;
    /** 完成の演出の間に、見出しの下のどこかを押すと呼ぶ。 */
    onSkipClear: () => void;
    // 盤面の外へ描くメニューやダイアログの操作をプレイ領域内の操作と区別するために使う。
    ref?: Ref<HTMLElement>;
    children: ReactNode;
  };

export function GamePlayFrame<Result>({
  progress,
  result,
  game,
  entryAnimation = true,
  metrics,
  trailingAction,
  canRestart,
  onRestart,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onBackToAppHome,
  onOpenHowToPlay,
  onOpenDiagnostics,
  renderResultScreen,
  onSkipClear,
  renderSettingsDialog,
  ref,
  children,
}: GamePlayFrameProps<Result>) {
  const [settingsOpen, setSettingsOpen] = useState(false);

  if (progress === "result" && result !== null) {
    return renderResultScreen(result);
  }

  return (
    <section
      ref={ref}
      {...getPlaySceneAttributes(game.groundDesign)}
      className="fixed inset-0 z-(--layer-overlay) flex min-h-svh flex-col overflow-hidden bg-[var(--browser-surface,var(--background))]"
    >
      <div
        aria-hidden="true"
        data-browser-surface="child"
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <div className="size-full bg-play-ground" />
      </div>
      <PlayGroundOverlay />
      <BrandIdentityHeader pinned seeThrough />
      <div
        className={cn(
          "flex min-h-0 flex-1 flex-col pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]",
          entryAnimation &&
            "animate-in duration-(--duration-slow) ease-enter fade-in motion-reduce:animate-none",
        )}
      >
        <div className={cn("contents", playGroundTextClassName)}>
          <PlayHeader
            title={game.name}
            metrics={metrics}
            trailingAction={trailingAction}
            canRestart={canRestart}
            onRestart={onRestart}
            onReplay={onReplay}
            onStartNewProblem={onStartNewProblem}
            onOpenGameHome={onOpenGameHome}
            onBackToAppHome={onBackToAppHome}
            onOpenHowToPlay={onOpenHowToPlay}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenDiagnostics={onOpenDiagnostics}
          />
        </div>
        {renderSettingsDialog({
          open: settingsOpen,
          onClose: () => setSettingsOpen(false),
        })}
        <div className="relative flex min-h-0 flex-1 flex-col">
          {children}
          {progress === "clearing" && <ClearSkipButton onSkip={onSkipClear} />}
        </div>
      </div>
      <BrowserBottomSurface seeThrough />
    </section>
  );
}
