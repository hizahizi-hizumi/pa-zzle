import { type ReactNode, useMemo, useRef, useState } from "react";
import { findKanaRowIndex } from "@/components/kana-key-layout";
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
import { listWadoKaichinMatchedPlaces } from "@/games/wado-kaichin/puzzle/rules";
import {
  createWadoKaichinTutorial,
  findWadoKaichinTutorialHint,
  findWadoKaichinTutorialTarget,
  followsWadoKaichinTutorialHint,
  WADO_KAICHIN_TUTORIAL_PROGRESS_STEP_COUNT,
  type WadoKaichinTutorialAction,
  type WadoKaichinTutorialBoardState,
  type WadoKaichinTutorialRuleId,
  type WadoKaichinTutorialTarget,
  wadoKaichinTutorialRecap,
} from "@/games/wado-kaichin/tutorial/tutorial";
import { useGuideDictionary } from "@/games/wado-kaichin/ui/use-guide-dictionary";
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

/** 選ばせる候補には指を出さず、輪郭だけを付ける。 */
function renderCue(
  target: WadoKaichinTutorialTarget,
  recallId: number | null,
): ReactNode {
  return target.type === "any-kanji" ? (
    <TutorialCue kind="mark" recallId={recallId} />
  ) : (
    <TutorialCue kind="pointer" placement="center" recallId={recallId} />
  );
}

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
  const { dictionary, complete } = useGuideDictionary(open);
  const tutorial = useMemo(
    () => createWadoKaichinTutorial(dictionary),
    [dictionary],
  );
  const [progress, setProgress] = useState<WadoKaichinTutorialProgress>(
    () => initialProgress ?? startTutorial(tutorial),
  );
  /** 示した所のほかを押した回数。印を濃くし直す。 */
  const [recallId, setRecallId] = useState<number | null>(null);
  /** 手を離した後に「ヒント」を求めてから、まだ漢字を入れていないか。 */
  const [hintRequested, setHintRequested] = useState(false);
  const [selectedRowIndex, setSelectedRowIndex] = useState(0);
  /** 直前に手順の漢字を入れた操作の番号。 */
  const [acknowledgedId, setAcknowledgedId] = useState<number | null>(null);
  const [operation, setOperation] = useState<WadoKaichinOperation | null>(null);
  const nextOperationIdRef = useRef(0);
  const { phase, stepIndex, boardState } = progress;
  const solved = phase === "solved" || phase === "completed";

  useWadoKaichinSoundEffects(operation, gameProgressByPhase[phase]);

  const { step } = getTutorialSituation(tutorial, progress);
  const released = phase === "playing" && step === null;
  // 本番の一覧が無い間は、ほかの読みを打っても漢字を並べられないので、始めから手がかりを出す。
  const hint =
    released && (hintRequested || !complete)
      ? findWadoKaichinTutorialHint(boardState)
      : null;
  const target =
    hint?.target ??
    (phase === "playing"
      ? findWadoKaichinTutorialTarget({ step }, boardState)
      : null);

  function recall(): void {
    setRecallId((current) => (current ?? -1) + 1);
  }

  function act(action: WadoKaichinTutorialAction): void {
    const moved = performTutorialAction(tutorial, progress, action);
    if (moved === progress) {
      recall();
      return;
    }
    setProgress(moved);
    setAcknowledgedId(null);
    if (action.type !== "place-kanji") {
      setRecallId(null);
      return;
    }
    setHintRequested(false);
    const { surroundings, puzzleState } = moved.boardState;
    if (puzzleState === boardState.puzzleState) {
      recall();
    } else {
      setRecallId(null);
      const id = nextOperationIdRef.current++;
      if (moved.stepIndex > stepIndex) {
        setAcknowledgedId(id);
      }
      setOperation({
        id,
        madeWordCount: listWadoKaichinMatchedPlaces(
          surroundings,
          puzzleState.center,
          dictionary,
        ).length,
      });
    }
  }

  function writeReading(draft: WadoKaichinReadingDraft): void {
    if (draft === boardState.draft) {
      return;
    }
    if (released && !complete && !followsWadoKaichinTutorialHint(draft)) {
      recall();
      return;
    }
    act({ type: "write-reading", draft });
  }

  /** 手順の間は、次に打つ字のある行だけを選べる。 */
  function selectRow(rowIndex: number): void {
    if (
      step !== null &&
      (target?.type !== "kana" || findKanaRowIndex(target.kana) !== rowIndex)
    ) {
      recall();
      return;
    }
    setSelectedRowIndex(rowIndex);
  }

  function restart(): void {
    setSelectedRowIndex(0);
    setAcknowledgedId(null);
    setRecallId(null);
    setHintRequested(false);
    setOperation(null);
    setProgress(startTutorial(tutorial));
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
  return (
    <TutorialOverlay
      open={open}
      game={wadoKaichinGameIdentity}
      intro={tutorial.intro}
      recap={wadoKaichinTutorialRecap}
      message={
        // 本番の一覧が無くて始めから出している手がかりより、外れた漢字への一言を先に見せる。
        hint && (hintRequested || !progress.violated)
          ? hint.message
          : getTutorialMessage(tutorial, progress, {
              entry: finish.entry,
              violationSettled: true,
            })
      }
      phase={phase}
      progress={
        solved ? 1 : stepIndex / WADO_KAICHIN_TUTORIAL_PROGRESS_STEP_COUNT
      }
      progressStepCount={WADO_KAICHIN_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={(intro) => (
        <TutorialBoard
          intro={intro}
          goalState={tutorial.goal()}
          dictionary={dictionary}
          boardState={boardState}
          interactionDisabled={!open || phase !== "playing"}
          clearing={open && phase === "solved"}
          completed={phase === "completed"}
          onClearAnimationComplete={() => setProgress(completeTutorial)}
          cue={target && { target, content: renderCue(target, recallId) }}
          acknowledgement={
            acknowledgedId === null ? null : (
              <TutorialCue kind="acknowledgement" id={acknowledgedId} />
            )
          }
          rowSelection={{ selectedRowIndex, onSelectRow: selectRow }}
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
      onRequestHint={
        released && hint === null ? () => setHintRequested(true) : null
      }
      renderHowToPlayDialog={(control) => (
        <WadoKaichinHowToPlayDialog {...control} />
      )}
      onClose={handleClose}
    />
  );
}
