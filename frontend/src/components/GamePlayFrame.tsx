import { type ReactNode, type Ref, useState } from "react";

import { BrandIdentityHeader } from "@/components/BrandIdentityHeader";
import { BrowserBottomSurface } from "@/components/BrowserBottomSurface";
import {
  type PlayGroundDesign,
  PlayGroundOverlay,
} from "@/components/PlayGroundOverlay";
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
    title: string;
    entryAnimation?: boolean;
    background?: ReactNode;
    groundDesign: PlayGroundDesign;
    metrics: readonly PlayHeaderMetric[];
    trailingAction?: ReactNode;
    renderResultScreen: (result: Result) => ReactNode;
    // 盤面の外へ描くメニューやダイアログの操作をプレイ領域内の操作と区別するために使う。
    ref?: Ref<HTMLElement>;
    children: ReactNode;
  };

export function GamePlayFrame<Result>({
  progress,
  result,
  title,
  entryAnimation = true,
  background,
  groundDesign,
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
      {...getPlaySceneAttributes(groundDesign)}
      className="fixed inset-0 z-(--layer-overlay) flex min-h-svh flex-col overflow-hidden bg-[var(--browser-surface,var(--background))]"
    >
      <div
        aria-hidden="true"
        data-browser-surface="child"
        className="pointer-events-none absolute inset-0 -z-10"
      >
        {background ?? <div className="size-full bg-background" />}
        <PlayGroundOverlay design={groundDesign} showsMotif />
      </div>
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
            title={title}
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
        {children}
      </div>
      <BrowserBottomSurface seeThrough />
    </section>
  );
}
