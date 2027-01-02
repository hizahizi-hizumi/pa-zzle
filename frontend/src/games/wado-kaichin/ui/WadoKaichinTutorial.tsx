import { useRef, useState } from "react";
import { TutorialCue } from "@/components/TutorialCue";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
} from "@/components/TutorialOverlay";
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
import type { WadoKaichinOperation } from "@/games/wado-kaichin/play/use-wado-kaichin-play";
import {
  addKanaToWadoKaichinDraft,
  changeKanaFormInWadoKaichinDraft,
  eraseWadoKaichinDraft,
  typeRomajiInWadoKaichinDraft,
  type WadoKaichinReadingDraft,
} from "@/games/wado-kaichin/puzzle/reading-draft";
import {
  findWadoKaichinTutorialTarget,
  listWadoKaichinTutorialMatchedPlaces,
  WADO_KAICHIN_TUTORIAL_PROGRESS_STEP_COUNT,
  type WadoKaichinTutorialAction,
  type WadoKaichinTutorialBoardState,
  type WadoKaichinTutorialRuleId,
  wadoKaichinTutorial,
  wadoKaichinTutorialRecap,
} from "@/games/wado-kaichin/tutorial/tutorial";
import { useWadoKaichinSoundEffects } from "@/games/wado-kaichin/ui/use-wado-kaichin-sound-effects";
import { WadoKaichinHowToPlayDialog } from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog";
import { TutorialBoard } from "@/games/wado-kaichin/ui/WadoKaichinTutorial/TutorialBoard";
import { wadoKaichinGameIdentity } from "@/games/wado-kaichin/ui/wado-kaichin-game-identity";

type WadoKaichinTutorialProgress = TutorialProgress<
  WadoKaichinTutorialRuleId,
  WadoKaichinTutorialBoardState
>;

const gameProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

type WadoKaichinTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: WadoKaichinTutorialProgress;
  onClose: () => void;
};

export function WadoKaichinTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: WadoKaichinTutorialProps) {
  const [progress, setProgress] = useState<WadoKaichinTutorialProgress>(
    () => initialProgress ?? startTutorial(wadoKaichinTutorial),
  );
  /** 示した所のほかを押した回数。印を濃くし直す。 */
  const [recallId, setRecallId] = useState<number | null>(null);
  const [operation, setOperation] = useState<WadoKaichinOperation | null>(null);
  const nextOperationIdRef = useRef(0);
  const { phase, stepIndex, boardState } = progress;
  const solved = phase === "solved" || phase === "completed";

  useWadoKaichinSoundEffects(operation, gameProgressByPhase[phase]);

  function act(action: WadoKaichinTutorialAction): void {
    const moved = performTutorialAction(wadoKaichinTutorial, progress, action);
    setRecallId((current) => (moved === progress ? (current ?? -1) + 1 : null));
    setProgress(moved);
    if (moved !== progress && action.type === "place-kanji") {
      setOperation({
        id: nextOperationIdRef.current++,
        madeWordCount: listWadoKaichinTutorialMatchedPlaces(moved.boardState)
          .length,
      });
    }
  }

  function writeReading(draft: WadoKaichinReadingDraft): void {
    if (draft !== boardState.draft) {
      act({ type: "write-reading", draft });
    }
  }

  function restart(): void {
    setRecallId(null);
    setOperation(null);
    setProgress(startTutorial(wadoKaichinTutorial));
  }

  function handleRestart(): void {
    restart();
    setProgress(finishTutorialIntro);
  }

  function handleClose(): void {
    restart();
    onClose();
  }

  function handleStartPlay(): void {
    restart();
    playStart?.onStart();
  }

  const finish: TutorialFinish = playStart
    ? {
        entry: "home",
        difficulty: playStart.difficulty,
        onStartPlay: handleStartPlay,
      }
    : { entry: "play", onReturnToPlay: handleClose };
  const target =
    phase === "playing"
      ? findWadoKaichinTutorialTarget(
          getTutorialSituation(wadoKaichinTutorial, progress),
          boardState,
        )
      : null;

  return (
    <TutorialOverlay
      open={open}
      game={wadoKaichinGameIdentity}
      intro={wadoKaichinTutorial.intro}
      recap={wadoKaichinTutorialRecap}
      message={getTutorialMessage(wadoKaichinTutorial, progress, {
        entry: finish.entry,
        violationSettled: true,
      })}
      phase={phase}
      progress={
        solved ? 1 : stepIndex / WADO_KAICHIN_TUTORIAL_PROGRESS_STEP_COUNT
      }
      progressStepCount={WADO_KAICHIN_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={(intro) => (
        <TutorialBoard
          intro={intro}
          boardState={boardState}
          interactionDisabled={!open || phase !== "playing"}
          clearing={open && phase === "solved"}
          onClearAnimationComplete={() => setProgress(completeTutorial)}
          cue={
            target && {
              target,
              content: (
                <>
                  <TutorialCue kind="mark" recallId={recallId} />
                  <TutorialCue
                    kind="pointer"
                    placement="center"
                    recallId={recallId}
                  />
                </>
              ),
            }
          }
          onPressKana={(kana) =>
            writeReading(addKanaToWadoKaichinDraft(boardState.draft, kana))
          }
          onTypeRomaji={(letter) =>
            writeReading(typeRomajiInWadoKaichinDraft(boardState.draft, letter))
          }
          onChangeKanaForm={() =>
            writeReading(changeKanaFormInWadoKaichinDraft(boardState.draft))
          }
          onEraseKana={() =>
            writeReading(eraseWadoKaichinDraft(boardState.draft))
          }
          onChooseKanji={(kanji) => act({ type: "place-kanji", kanji })}
        />
      )}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <WadoKaichinHowToPlayDialog {...control} />
      )}
      onClose={handleClose}
    />
  );
}
