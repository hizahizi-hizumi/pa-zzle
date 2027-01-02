import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import { TutorialCue } from "@/components/TutorialCue";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import type { PegSolitaireOperation } from "@/games/peg-solitaire/play/use-peg-solitaire-play";
import { isPegSolitaireStuck } from "@/games/peg-solitaire/puzzle/rules";
import {
  findPegSolitaireTutorialHint,
  PEG_SOLITAIRE_TUTORIAL_PROGRESS_STEP_COUNT,
  type PegSolitaireTutorialAction,
  type PegSolitaireTutorialBoardState,
  type PegSolitaireTutorialRuleId,
  pegSolitaireTutorial,
  pegSolitaireTutorialBoard,
} from "@/games/peg-solitaire/tutorial/tutorial";
import { PegSolitaireClearAnimation } from "@/games/peg-solitaire/ui/board/clear/PegSolitaireClearAnimation";
import { PegSolitaireBoard } from "@/games/peg-solitaire/ui/board/PegSolitaireBoard";
import { PegSolitaireHowToPlayDialog } from "@/games/peg-solitaire/ui/PegSolitaireHowToPlayDialog";
import { PegSolitaireUndoBar } from "@/games/peg-solitaire/ui/PegSolitaireUndoBar";
import { pegSolitaireGameIdentity } from "@/games/peg-solitaire/ui/peg-solitaire-game-identity";
import { usePegSolitaireSoundEffects } from "@/games/peg-solitaire/ui/use-peg-solitaire-sound-effects";
import { useStuckNotice } from "@/games/peg-solitaire/ui/use-stuck-notice";
import type { GameProgress } from "@/games/play";
import {
  completeTutorial,
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialPhase,
  type TutorialProgress,
} from "@/games/tutorial";

type PegSolitaireTutorialProgress = TutorialProgress<
  PegSolitaireTutorialRuleId,
  PegSolitaireTutorialBoardState
>;

type PegSolitaireTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: PegSolitaireTutorialProgress;
  onClose: () => void;
};

/** 跳んで間のペグが消えたのを見届けてから、次の一言と印へ替える。 */
const NEXT_STEP_DELAY_MS = 900;

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

const goalBoardState = pegSolitaireTutorial.goal();

export function PegSolitaireTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: PegSolitaireTutorialProps) {
  const [progress, setProgress] = useState<PegSolitaireTutorialProgress>(
    () => initialProgress ?? startTutorial(pegSolitaireTutorial),
  );
  // 前の指を離す前に触れた穴は、描き直す前の関数で知らされるので、描いた進み具合ではなく最新の進み具合から進める。
  const latestProgressRef = useRef(progress);
  useLayoutEffect(() => {
    latestProgressRef.current = progress;
  }, [progress]);
  const [finishedStep, setFinishedStep] = useState<{
    progress: PegSolitaireTutorialProgress;
    previous: PegSolitaireTutorialProgress;
  } | null>(null);
  const [hintRequested, setHintRequested] = useState(false);
  const [recall, setRecall] = useState<{
    progress: PegSolitaireTutorialProgress;
    id: number;
  } | null>(null);
  const [operation, setOperation] = useState<PegSolitaireOperation | null>(
    null,
  );
  // 開き直しても同じ操作とみなされないよう、もう一度始めても数え直さない。
  const operationIdRef = useRef(0);
  const recallIdRef = useRef(0);

  const { boardState } = progress;
  const { selectedHoleIndex } = boardState;
  const { step } = getTutorialSituation(pegSolitaireTutorial, progress);
  const playing = progress.phase === "playing";
  const lingering = playing && finishedStep?.progress === progress;
  const shownProgress = lingering ? finishedStep.previous : progress;
  const guide = step?.guide ?? null;
  const hintRequestable =
    playing && guide === null && !lingering && !progress.violated;
  const hintShown = hintRequestable && hintRequested;
  const stuckNoticeShown = useStuckNotice(
    isPegSolitaireStuck(pegSolitaireTutorialBoard, boardState.pegs),
    boardState.pegs,
  );
  usePegSolitaireSoundEffects(operation, soundProgressByPhase[progress.phase]);

  useEffect(() => {
    if (!open || !lingering) {
      return;
    }
    const timer = window.setTimeout(
      () =>
        setFinishedStep((current) =>
          current === finishedStep ? null : current,
        ),
      NEXT_STEP_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, lingering, finishedStep]);

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function handleAction(action: PegSolitaireTutorialAction): void {
    const current = latestProgressRef.current;
    const next = performTutorialAction(pegSolitaireTutorial, current, action);
    if (next === current) {
      const { step: currentStep } = getTutorialSituation(
        pegSolitaireTutorial,
        current,
      );
      if (currentStep?.guide || current.violated) {
        recallIdRef.current += 1;
        setRecall({ progress: current, id: recallIdRef.current });
      }
      return;
    }
    latestProgressRef.current = next;
    operationIdRef.current += 1;
    setOperation(
      next.boardState.operation && {
        id: operationIdRef.current,
        ...next.boardState.operation,
      },
    );
    // 指したペグを選んだだけではヒントを消さず、跳ぶ先の穴を続けて指す。
    if (next.boardState.pegs !== current.boardState.pegs) {
      setHintRequested(false);
    }
    if (next.stepIndex !== current.stepIndex) {
      setFinishedStep({ progress: next, previous: current });
    }
    setProgress(next);
  }

  function reset(): void {
    setFinishedStep(null);
    setHintRequested(false);
    setRecall(null);
    setOperation(null);
    setProgress(startTutorial(pegSolitaireTutorial));
  }

  function handleRestart(): void {
    reset();
    setProgress(finishTutorialIntro);
  }

  function handleClose(): void {
    reset();
    onClose();
  }

  const finish: TutorialFinish = playStart
    ? {
        entry: "home",
        difficulty: playStart.difficulty,
        onStartPlay() {
          reset();
          playStart.onStart();
        },
      }
    : { entry: "play", onReturnToPlay: handleClose };

  const recallId = recall?.progress === progress ? recall.id : null;

  function renderCueAt(
    holeIndex: number,
    cue: ReactNode,
  ): ReadonlyMap<number, ReactNode> {
    return new Map([
      [
        holeIndex,
        <span
          key="cue"
          aria-hidden="true"
          data-hole-cue=""
          className="pointer-events-none absolute inset-0 rounded-full"
        >
          {cue}
        </span>,
      ],
    ]);
  }

  function renderCues(): ReadonlyMap<number, ReactNode> | undefined {
    const jump =
      guide?.jump ??
      (hintShown ? findPegSolitaireTutorialHint(boardState) : null);
    if (!playing || lingering || jump === null) {
      return undefined;
    }
    if (guide?.gesture === "drag" && selectedHoleIndex === null) {
      return renderCueAt(
        jump.from,
        <TutorialCue
          kind="pointer"
          placement="center"
          swipe="up"
          swipeSpan={2}
          recallId={recallId}
          ground="light"
        />,
      );
    }
    return renderCueAt(
      selectedHoleIndex === jump.from ? jump.to : jump.from,
      <TutorialCue
        kind="pointer"
        placement="center"
        recallId={recallId}
        ground="light"
      />,
    );
  }

  function renderBoard({
    scene,
    playing: introPlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <div className="flex w-[min(100cqw,100cqh-4rem,28rem)] flex-col gap-2 pb-2">
        <div className="aspect-square p-2">
          <PegSolitaireClearAnimation
            active={progress.phase === "solved"}
            onComplete={handleClearAnimationComplete}
          >
            <TutorialCrossFadeIntroScene
              scene={scene}
              playing={introPlaying}
              onSceneEnd={onSceneEnd}
            >
              {(showsGoal) => {
                const shownState = showsGoal ? goalBoardState : boardState;
                return (
                  <PegSolitaireBoard
                    board={pegSolitaireTutorialBoard}
                    pegs={shownState.pegs}
                    selectedHoleIndex={shownState.selectedHoleIndex}
                    operation={showsGoal ? null : operation}
                    interactionDisabled={showsGoal || !playing}
                    holeOverlays={showsGoal ? undefined : renderCues()}
                    onOperate={handleAction}
                  />
                );
              }}
            </TutorialCrossFadeIntroScene>
          </PegSolitaireClearAnimation>
        </div>
        <PegSolitaireUndoBar
          stuckNoticeShown={stuckNoticeShown}
          canUndo={playing && boardState.undoPegs.length > 0}
          undoOverlay={
            stuckNoticeShown && (
              <TutorialCue kind="mark" recallId={recallId} ground="light" />
            )
          }
          onUndo={() => handleAction({ type: "undo" })}
        />
      </div>
    );
  }

  return (
    <TutorialOverlay
      open={open}
      game={pegSolitaireGameIdentity}
      intro={pegSolitaireTutorial.intro}
      recap={pegSolitaireTutorial.rules.map((rule) => rule.label)}
      message={getTutorialMessage(pegSolitaireTutorial, shownProgress, {
        entry: finish.entry,
        violationSettled: stuckNoticeShown,
      })}
      phase={progress.phase}
      progress={
        progress.phase === "solved" || progress.phase === "completed"
          ? 1
          : progress.stepIndex / PEG_SOLITAIRE_TUTORIAL_PROGRESS_STEP_COUNT
      }
      progressStepCount={PEG_SOLITAIRE_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <PegSolitaireHowToPlayDialog {...control} />
      )}
      onRequestHint={
        hintRequestable && !hintShown ? () => setHintRequested(true) : null
      }
      onClose={handleClose}
    />
  );
}
