import { useCallback, useEffect, useState } from "react";

import { TutorialCue } from "@/components/TutorialCue";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
} from "@/components/TutorialOverlay";
import { MAKE_24_DISPLAY_NAME } from "@/games/make-24/display-name";
import type { Make24FormulaInput } from "@/games/make-24/play/formula-writing";
import { useFormulaWriting } from "@/games/make-24/play/use-formula-writing";
import {
  type Make24Formula,
  type Make24FormulaEdit,
  readsSameMake24FormulaToken,
} from "@/games/make-24/puzzle/formula";
import {
  describeMake24TutorialFreePlay,
  describeMake24TutorialHint,
  findMake24TutorialEdit,
  findMake24TutorialGuidedEdit,
  findMake24TutorialMadeRange,
  getMake24TutorialProgressRatio,
  MAKE_24_TUTORIAL_PROGRESS_STEP_COUNT,
  type Make24TutorialBoardState,
  type Make24TutorialRuleId,
  make24Tutorial,
  make24TutorialNumbers,
  make24TutorialRecap,
} from "@/games/make-24/tutorial/tutorial";
import type {
  FormulaCue,
  FormulaHighlight,
} from "@/games/make-24/ui/board/formula-cue";
import { useFormulaClearHold } from "@/games/make-24/ui/board/use-formula-clear-hold";
import { useFormulaSoundEffects } from "@/games/make-24/ui/board/use-formula-sound-effects";
import { Make24Ground } from "@/games/make-24/ui/Make24Ground";
import { Make24HowToPlayDialog } from "@/games/make-24/ui/Make24HowToPlayDialog";
import { TutorialBoard } from "@/games/make-24/ui/Make24Tutorial/TutorialBoard";
import { make24GroundDesign } from "@/games/make-24/ui/make-24-ground-design";
import { make24Pictogram } from "@/games/make-24/ui/make-24-pictogram";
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

/** 出た答えを読んでから、次の一言と印へ替える。 */
const RESULT_HOLD_MS = 1200;
/** 押す所を探させる手順で、手が止まったとみなして次に押す所を示すまでの時間。 */
const SEARCH_IDLE_CUE_DELAY_MS = 8000;

type Make24TutorialProgress = TutorialProgress<
  Make24TutorialRuleId,
  Make24TutorialBoardState
>;

type Make24TutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: Make24TutorialProgress;
  onClose: () => void;
};

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

const madeCue = <TutorialCue kind="achievement" />;

function pointsAtNumber(edit: Make24FormulaEdit): boolean {
  return edit.type === "insert" && edit.token.kind === "number";
}

/** 示した1回に当たる押し方か。続けて打つ数字は、示した数の途中までを受ける。 */
function followsEdit(
  input: Make24FormulaInput,
  edit: Make24FormulaEdit,
  pendingDigits: string | null,
): boolean {
  switch (input.type) {
    case "insert":
      return (
        edit.type === "insert" &&
        readsSameMake24FormulaToken(input.token, edit.token)
      );
    case "type-digit":
      return (
        edit.type === "insert" &&
        edit.token.kind === "number" &&
        String(edit.token.value).startsWith(
          `${pendingDigits ?? ""}${input.digit}`,
        )
      );
    case "delete":
    case "move-caret":
      return edit.type === input.type;
  }
}

/** 縦の線を、示した所から離すか、近づけない動かし方か。 */
function missesCaretTarget(
  input: Make24FormulaInput,
  edit: Make24FormulaEdit,
  { caret }: Make24Formula,
): boolean {
  return (
    input.type === "move-caret" &&
    edit.type === "move-caret" &&
    Math.abs(input.caret - edit.caret) >= Math.abs(caret - edit.caret)
  );
}

export function Make24Tutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: Make24TutorialProps) {
  const [progress, setProgress] = useState<Make24TutorialProgress>(
    () => initialProgress ?? startTutorial(make24Tutorial),
  );
  /** 手順を終えた手の答えを読ませている間の、前の手順。 */
  const [heldProgress, setHeldProgress] =
    useState<Make24TutorialProgress | null>(null);
  /** 「ヒント」を求めたか、手が止まったときの式の字。縦の線を動かす間は残し、式が変わったら消す。 */
  const [hintedTokens, setHintedTokens] = useState<
    Make24Formula["tokens"] | null
  >(null);
  const [recallId, setRecallId] = useState<number | null>(null);

  const { boardState, phase, stepIndex } = progress;
  const { formula } = boardState;
  const playing = phase === "playing";
  const solved = phase === "solved" || phase === "completed";
  const situation = getTutorialSituation(make24Tutorial, progress);
  const { step } = situation;
  const holding = heldProgress !== null;
  const shownProgress = heldProgress ?? progress;
  const guided = step?.kind === "guided";
  const hinted = hintedTokens === formula.tokens;

  const { pendingDigits, operation, write, reset } = useFormulaWriting(
    make24TutorialNumbers,
    formula,
    acceptFormula,
  );

  useEffect(() => {
    if (!open || heldProgress === null) {
      return;
    }
    const timer = window.setTimeout(
      () => setHeldProgress(null),
      RESULT_HOLD_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, heldProgress]);

  const searching = playing && step !== null && !guided && !holding && !hinted;
  useEffect(() => {
    if (!open || !searching) {
      return;
    }
    const timer = window.setTimeout(
      () => setHintedTokens(progress.boardState.formula.tokens),
      SEARCH_IDLE_CUE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, searching, progress]);

  useFormulaSoundEffects(operation, soundProgressByPhase[phase]);
  const handleClearHoldEnd = useCallback(
    () => setProgress(completeTutorial),
    [],
  );
  useFormulaClearHold(open && phase === "solved", handleClearHoldEnd);

  function acceptFormula(next: Make24Formula): boolean {
    const moved = performTutorialAction(make24Tutorial, progress, {
      type: "write",
      formula: next,
    });
    if (moved === progress) {
      return false;
    }
    setProgress(moved);
    if (moved.stepIndex !== stepIndex) {
      setHeldProgress({ ...progress, violated: false });
    }
    return true;
  }

  function recallCue(): void {
    setRecallId((current) => (current ?? -1) + 1);
  }

  function handleInput(input: Make24FormulaInput): void {
    if (!playing) {
      return;
    }
    // 押す所が決まっている間は、ほかの所を押しても式を変えず、印を濃くし直す。
    const guidedEdit = guided
      ? findMake24TutorialEdit(situation, boardState)
      : null;
    if (guidedEdit && !followsEdit(input, guidedEdit, pendingDigits)) {
      recallCue();
      return;
    }
    if (guidedEdit && missesCaretTarget(input, guidedEdit, formula)) {
      recallCue();
    } else {
      setRecallId(null);
    }
    write(input);
  }

  function restart(): void {
    reset();
    setHintedTokens(null);
    setRecallId(null);
    setHeldProgress(null);
    setProgress(startTutorial(make24Tutorial));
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

  function getCue(): FormulaCue | null {
    if (!playing || holding) {
      return null;
    }
    const edit = hinted
      ? findMake24TutorialEdit(situation, boardState)
      : findMake24TutorialGuidedEdit(situation, boardState);
    return (
      edit && {
        edit,
        content: pointsAtNumber(edit) ? (
          // 数のボタンの下には記号のボタンが並ぶので、指を中の右下に置き、数の字も隠さない。
          // 指をずらすと重なりの順がこの中に閉じるので、ずらす要素ごと記号のボタンより前に出す。
          <>
            <TutorialCue kind="mark" recallId={recallId} />
            <span className="absolute inset-0 z-10 translate-x-[22%] translate-y-[8%]">
              <TutorialCue
                kind="pointer"
                placement="center"
                outlined={false}
                recallId={recallId}
              />
            </span>
          </>
        ) : (
          <TutorialCue kind="pointer" placement="below" recallId={recallId} />
        ),
      }
    );
  }

  /** 示したとおりに入れた字と、選んで作れた所に、正しい手の合図を重ねる。 */
  function getHighlight(): FormulaHighlight | null {
    if (heldProgress && playing) {
      const heldStep = getTutorialSituation(make24Tutorial, heldProgress).step;
      const madeRange =
        heldStep?.kind === "guided"
          ? null
          : findMake24TutorialMadeRange(boardState);
      if (madeRange) {
        return { ...madeRange, content: madeCue };
      }
    }
    return playing && (guided || holding) && operation?.type === "inserted"
      ? {
          start: formula.caret - 1,
          end: formula.caret,
          content: <TutorialCue kind="acknowledgement" id={operation.id} />,
        }
      : null;
  }

  function getMessage(entry: TutorialFinish["entry"]): TutorialMessage {
    if (playing && step === null && !holding) {
      if (hinted) {
        return describeMake24TutorialHint(boardState);
      }
      if (!progress.violated) {
        return describeMake24TutorialFreePlay(boardState);
      }
    }
    return getTutorialMessage(make24Tutorial, shownProgress, {
      entry,
      violationSettled: true,
    });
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
      presentation="stage"
      open={open}
      title={MAKE_24_DISPLAY_NAME}
      pictogram={make24Pictogram}
      background={<Make24Ground />}
      groundDesign={make24GroundDesign}
      intro={make24Tutorial.intro}
      recap={make24TutorialRecap}
      message={getMessage(finish.entry)}
      phase={shownProgress.phase}
      progress={getMake24TutorialProgressRatio(stepIndex, solved)}
      progressStepCount={MAKE_24_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={(intro) => (
        <TutorialBoard
          intro={intro}
          formula={formula}
          pendingDigits={pendingDigits}
          operation={operation}
          cleared={solved}
          interactionDisabled={!open || !playing}
          cue={getCue()}
          highlight={getHighlight()}
          onInput={handleInput}
        />
      )}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      onRequestHint={
        playing && step === null && !holding && !hinted
          ? () => setHintedTokens(formula.tokens)
          : null
      }
      renderHowToPlayDialog={(control) => (
        <Make24HowToPlayDialog {...control} />
      )}
      onClose={handleClose}
    />
  );
}
