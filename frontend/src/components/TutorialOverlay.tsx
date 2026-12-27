import { Dialog as DialogPrimitive } from "radix-ui";
import { type ReactNode, useRef, useState } from "react";
import type { GamePictogramSource } from "@/components/GamePictogram";
import type { HowToPlayDialogControl } from "@/components/how-to-play-dialog-control";
import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import {
  type TutorialFinish,
  type TutorialStageBoardIntro,
  type TutorialStageHintPlacement,
  TutorialStageScreen,
} from "@/components/TutorialOverlay/TutorialStageScreen";
import {
  type TutorialMusicState,
  useTutorialMusicState,
} from "@/components/tutorial-music-state";

import { Dialog, DialogPortal } from "@/components/ui/dialog";
import type { DifficultyLevel } from "@/games/difficulty";
import type {
  TutorialIntro,
  TutorialMessage,
  TutorialPhase,
} from "@/games/tutorial";

export type {
  TutorialFinish,
  TutorialIntroScene,
  TutorialStageBoardIntro,
} from "@/components/TutorialOverlay/TutorialStageScreen";

export type TutorialPlayStart = {
  difficulty: DifficultyLevel;
  onStart: () => void;
};

type TutorialOverlayProps = {
  presentation: "stage";
  open: boolean;
  title: string;
  pictogram: GamePictogramSource;
  background: ReactNode;
  groundDesign: PlayGroundDesign;
  intro: TutorialIntro;
  recap: readonly string[];
  message: TutorialMessage;
  phase: TutorialPhase;
  spotlighting?: boolean;
  progress: number;
  progressStepCount: number;
  finish: TutorialFinish;
  renderBoard: (intro: TutorialStageBoardIntro) => ReactNode;
  onIntroEnd: () => void;
  onRestart: () => void;
  onRequestHint?: (() => void) | null;
  /** 渡している間だけ「次へ」を出し、読み終えた人が押して一言を先へ進める。 */
  onAdvance?: (() => void) | null;
  hintPlacement?: TutorialStageHintPlacement;
  renderHowToPlayDialog?: (control: HowToPlayDialogControl) => ReactNode;
  renderPhrase?: (phrase: string) => ReactNode;
  onClose: () => void;
};

function getMusicState(
  open: boolean,
  phase: TutorialPhase,
): TutorialMusicState {
  if (!open) {
    return "closed";
  }
  return phase === "solved" || phase === "completed" ? "solved" : "solving";
}

export function TutorialOverlay({
  open,
  title,
  pictogram,
  background,
  groundDesign,
  intro,
  recap,
  message,
  phase,
  spotlighting = false,
  progress,
  progressStepCount,
  finish,
  renderBoard,
  onIntroEnd,
  onRestart,
  onRequestHint = null,
  onAdvance = null,
  hintPlacement = "after-message",
  renderHowToPlayDialog,
  renderPhrase,
  onClose,
}: TutorialOverlayProps) {
  useTutorialMusicState(getMusicState(open, phase));
  const screenRef = useRef<HTMLDivElement>(null);
  const [howToPlayOpen, setHowToPlayOpen] = useState(false);

  // 閉じるボタンに最初のフォーカスを置くと、開いた直後から枠が出るので、画面そのものに置く。
  function handleOpenAutoFocus(event: Event) {
    event.preventDefault();
    screenRef.current?.focus();
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      onClose();
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {/* ブラウザ上端の色をプレイ画面の背景につなげるため、暗幕を敷かない。 */}
      <DialogPortal>
        <DialogPrimitive.Content
          onOpenAutoFocus={handleOpenAutoFocus}
          className="fixed inset-0 z-(--layer-overlay) flex min-h-svh flex-col overflow-hidden bg-[var(--browser-surface,var(--background))] outline-none duration-(--duration-fast) data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0"
        >
          <TutorialStageScreen
            ref={screenRef}
            title={title}
            pictogram={pictogram}
            background={background}
            groundDesign={groundDesign}
            intro={intro}
            recap={recap}
            message={message}
            phase={phase}
            spotlighting={spotlighting}
            progress={progress}
            progressStepCount={progressStepCount}
            finish={finish}
            renderBoard={renderBoard}
            onIntroEnd={onIntroEnd}
            onRestart={onRestart}
            onRequestHint={onRequestHint}
            onAdvance={onAdvance}
            hintPlacement={hintPlacement}
            onOpenHowToPlay={
              renderHowToPlayDialog ? () => setHowToPlayOpen(true) : null
            }
            renderPhrase={renderPhrase}
          />
          {renderHowToPlayDialog?.({
            open: howToPlayOpen,
            onClose: () => setHowToPlayOpen(false),
          })}
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}
