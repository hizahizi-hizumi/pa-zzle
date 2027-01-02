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
  describePegSolitaireTutorialHint,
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
import { useJumpSettled } from "@/games/peg-solitaire/ui/use-jump-settled";
import { usePegSolitaireSoundEffects } from "@/games/peg-solitaire/ui/use-peg-solitaire-sound-effects";
import type { GameProgress } from "@/games/play";
import {
  completeTutorial,
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialMessage,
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
  const [messageBeforeSolved, setMessageBeforeSolved] =
    useState<TutorialMessage | null>(null);

  const { boardState } = progress;
  const { selectedHoleIndex } = boardState;
  const { step } = getTutorialSituation(pegSolitaireTutorial, progress);
  const playing = progress.phase === "playing";
  const lingering = playing && finishedStep?.progress === progress;
  const shownProgress = lingering ? finishedStep.previous : progress;
  const guide = step?.guide ?? null;
  const isStuck = isPegSolitaireStuck(
    pegSolitaireTutorialBoard,
    boardState.pegs,
  );
  const hintRequestable = playing && guide === null && !lingering && !isStuck;
  const hintShown = hintRequestable && hintRequested;
  const stuckNoticeShown = useJumpSettled(isStuck, boardState.pegs);
  const solved = progress.phase === "solved";
  const solvedJumpSettled = useJumpSettled(solved, boardState.pegs);
  // 最後のペグが着くまでは、解き終える前の一言と進み具合のままにする。
  const landing = solved && !solvedJumpSettled;
  const shownPhase = landing ? "playing" : progress.phase;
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
    const currentGuide = getTutorialSituation(pegSolitaireTutorial, current)
      .step?.guide;
    const nextOperation = next.boardState.operation;
    const missed =
      currentGuide == null
        ? next === current && current.violated
        : next.stepIndex === current.stepIndex &&
          (next === current || nextOperation?.type !== "peg-selected");
    if (missed) {
      recallIdRef.current += 1;
      setRecall({ progress: next, id: recallIdRef.current });
    }
    if (next === current) {
      return;
    }
    latestProgressRef.current = next;
    operationIdRef.current += 1;
    setOperation(
      nextOperation && { id: operationIdRef.current, ...nextOperation },
    );
    // 指したペグを選んだだけではヒントを消さず、跳ぶ先の穴を続けて指す。
    if (next.boardState.pegs !== current.boardState.pegs) {
      setHintRequested(false);
    }
    if (next.stepIndex !== current.stepIndex) {
      setFinishedStep({
        progress: next,
        previous: { ...current, violated: false },
      });
    }
    if (next.phase === "solved") {
      setMessageBeforeSolved(shownMessage);
    }
    setProgress(next);
  }

  function handleRequestHint(): void {
    // 跳べないわけを言ったままにせず、ヒントのわけに替える。
    setProgress((current) => ({ ...current, violated: false }));
    setHintRequested(true);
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

  function createHoleCue(
    holeIndex: number,
    cue: ReactNode,
  ): [holeIndex: number, cue: ReactNode] {
    return [
      holeIndex,
      <span
        key="cue"
        aria-hidden="true"
        data-hole-cue=""
        className="pointer-events-none absolute inset-0 rounded-full"
      >
        {cue}
      </span>,
    ];
  }

  function renderCues(): ReadonlyMap<number, ReactNode> | undefined {
    const jump =
      guide?.jump ??
      (hintShown ? findPegSolitaireTutorialHint(boardState) : null);
    if (!playing || lingering || jump === null) {
      return undefined;
    }
    if (guide?.gesture === "drag" && selectedHoleIndex === null) {
      return new Map([
        createHoleCue(
          jump.from,
          <TutorialCue
            kind="pointer"
            placement="center"
            outlined={false}
            swipe="up"
            swipeSpan={2}
            recallId={recallId}
            ground="light"
          />,
        ),
        createHoleCue(
          jump.to,
          <TutorialCue kind="mark" recallId={recallId} ground="light" />,
        ),
      ]);
    }
    return new Map([
      createHoleCue(
        selectedHoleIndex === jump.from ? jump.to : jump.from,
        <TutorialCue
          kind="pointer"
          placement="center"
          recallId={recallId}
          ground="light"
        />,
      ),
    ]);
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

  const message = getTutorialMessage(pegSolitaireTutorial, shownProgress, {
    entry: finish.entry,
    // 行き詰まりは、最後のペグが着いてから言う。
    violationSettled: !isStuck || stuckNoticeShown,
  });
  const hintMessage =
    hintShown && !progress.violated
      ? describePegSolitaireTutorialHint(boardState)
      : null;
  const shownMessage =
    landing && messageBeforeSolved !== null
      ? messageBeforeSolved
      : (hintMessage ?? message);

  return (
    <TutorialOverlay
      open={open}
      game={pegSolitaireGameIdentity}
      intro={pegSolitaireTutorial.intro}
      recap={pegSolitaireTutorial.rules.map((rule) => rule.label)}
      message={shownMessage}
      phase={shownPhase}
      progress={
        shownPhase === "solved" || shownPhase === "completed"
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
      onRequestHint={hintRequestable && !hintShown ? handleRequestHint : null}
      onClose={handleClose}
    />
  );
}
