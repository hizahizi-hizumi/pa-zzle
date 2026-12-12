import { Pencil } from "lucide-react";
import { useCallback, useRef, useState } from "react";

import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayExample } from "@/components/HowToPlayExample";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import {
  HowToPlayPressHint,
  type HowToPlayPressHintPointer,
} from "@/components/HowToPlayPressHint";
import {
  HowToPlayVerdict,
  type HowToPlayVerdictLabels,
} from "@/components/HowToPlayVerdict";
import { PlayActionButton } from "@/components/PlayActionButton";
import type {
  FukumenzanOperation,
  FukumenzanSelection,
} from "@/games/fukumenzan/play/fukumenzan-play-state";
import { getFukumenzanCandidateOperationType } from "@/games/fukumenzan/play/use-fukumenzan-play";
import {
  type FukumenzanEquation,
  listFukumenzanLetters,
} from "@/games/fukumenzan/puzzle/equation";
import {
  isFukumenzanSolved,
  listFukumenzanLeadingZeroLetters,
  listFukumenzanMiscalculatedColumns,
} from "@/games/fukumenzan/puzzle/rules";
import type {
  FukumenzanDigit,
  FukumenzanPuzzleState,
} from "@/games/fukumenzan/puzzle/state";
import {
  placeFukumenzanDigit,
  returnFukumenzanDigit,
  toggleFukumenzanCandidate,
} from "@/games/fukumenzan/puzzle/transitions";
import { FukumenzanCardRow } from "@/games/fukumenzan/ui/board/FukumenzanCardRow";
import { FukumenzanDraggedCard } from "@/games/fukumenzan/ui/board/FukumenzanDraggedCard";
import { FukumenzanEquationBoard } from "@/games/fukumenzan/ui/board/FukumenzanEquationBoard";
import {
  fukumenzanSelectionKeeperAttributes,
  useFukumenzanInput,
} from "@/games/fukumenzan/ui/board/use-fukumenzan-input";
import {
  createExamplePuzzleState,
  describeCarrySum,
  describeOtherRuleMark,
  describeRuleReason,
  type FukumenzanExampleInput,
  findExampleHint,
  findExampleStep,
  getExampleLetterIndex,
  isExampleChanged,
  judgeExample,
} from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/example-board";
import {
  type FukumenzanExampleVerdict,
  type FukumenzanHowToPlayExample,
  getExampleProblem,
} from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/example-definitions";
import {
  cardlessExampleClassName,
  exampleFigureClassName,
  exampleFigureStyle,
  getExampleEquationStyle,
} from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/figure-size";
import {
  getExampleEquationAttributes,
  gridNudgeClassName,
  gridNudgeTargetAttributes,
} from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/use-equation-grid";
import { fukumenzanToneClassNames } from "@/games/fukumenzan/ui/fukumenzan-tone";
import { FUKUMENZAN_INPUT_LABELS } from "@/games/fukumenzan/ui/input-labels";
import { useFukumenzanSoundEffects } from "@/games/fukumenzan/ui/use-fukumenzan-sound-effects";
import { cn } from "@/lib/utils";

/** 判定の言葉。 */
const verdictLabels = {
  "leading-zero": { allowed: "できる", disallowed: "できない" },
  sum: { allowed: "合う", disallowed: "合わない" },
} as const satisfies Record<FukumenzanExampleVerdict, HowToPlayVerdictLabels>;

/**
 * 空の文字の手がかり。枠はマスの外に、マスと同じ角の丸い形で引き、マスの角から少し外へ出る × の数の丸と、
 * 選んだ文字の輪郭にかけない。指は、マスの中央の文字を避けて角に置く。
 */
const emptyLetterHint = (
  <HowToPlayPressHint
    frame="outside"
    outline="rounded"
    pointer="inside-corner"
  />
);

/**
 * 札の入った文字の手がかり。札の面はマスいっぱいに広がり、指をマスのどの角に置いても、札の数字・札の縁・隣の文字の札・
 * 線・札の並びのどれかにかかるので、指を置かず枠だけにする。
 */
const placedLetterHint = (
  <HowToPlayPressHint frame="outside" outline="rounded" pointer="none" />
);

/**
 * メモの切り替えの手がかり。オンの姿もボタンの縁を点線で囲むので、枠はボタンの外に引いてオンの姿と紛れないようにする。
 * 指はアイコンと名前を避けて角に置く。
 */
const notesHint = (
  <HowToPlayPressHint frame="outside" pointer="inside-corner" />
);

/** 札の手がかり。枠は札の内側に引き、札の縁取りにかけない。 */
function renderCardHint(pointer: HowToPlayPressHintPointer) {
  return <HowToPlayPressHint frame="inside" pointer={pointer} />;
}

/**
 * 札の手がかりの指。空いた場所は中央に置く。ほかの札は、札いっぱいの数字に触れないよう、角に半分を外へ出して置く。
 */
function getCardHintPointer(
  puzzleState: FukumenzanPuzzleState,
  digit: FukumenzanDigit,
): HowToPlayPressHintPointer {
  return puzzleState.placedDigits.includes(digit) ? "center" : "outside-corner";
}

/** 例の下の言葉。判定のある例は判定とわけを、判定の無い例は打ち終えた手で起きたことを出す。 */
function renderCaption(
  example: FukumenzanHowToPlayExample,
  problem: FukumenzanEquation,
  puzzleState: FukumenzanPuzzleState,
  input: FukumenzanExampleInput,
) {
  if (example.verdict !== undefined) {
    return (
      <HowToPlayVerdict
        verdict={judgeExample(example.verdict, puzzleState, problem)}
        labels={verdictLabels[example.verdict]}
        reason={describeOtherRuleMark(example.verdict, puzzleState, problem)}
        ruleReason={describeRuleReason(example.verdict, puzzleState, problem)}
      />
    );
  }
  if (example.carrySum) {
    const sum = describeCarrySum(puzzleState, problem);
    return (
      <HowToPlayCaptionLayers
        layers={[{ id: "sum", shown: sum !== undefined, content: sum }]}
      />
    );
  }
  if (example.outcomes === undefined) {
    return undefined;
  }
  const step = findExampleStep(example, puzzleState, input);
  return (
    <HowToPlayCaptionLayers
      layers={example.outcomes.flatMap((outcome, index) =>
        outcome === null
          ? []
          : [{ id: String(index), shown: step === index, content: outcome }],
      )}
    />
  );
}

type TouchableExampleProps = {
  example: FukumenzanHowToPlayExample;
  /** 描いたときのメモの切り替え。渡さなければオフで始める。 */
  initialNotesMode?: boolean;
  /** 描いたときの選び。渡さなければ何も選ばずに始める。 */
  initialSelection?: FukumenzanSelection;
};

/**
 * 触れる例。本番の式と札の列の部品と本番の入力で、札と文字をどちらの順で押しても札が入り、札を運んでも入る。
 * 札の入った文字から別の文字へ運ぶと札が移り、札の入った文字を押してから空いた場所を押すと札が列へ戻る。メモの切り替えを
 * 置いた例では、オンの間に文字と札を押すと候補を書くか消す。札の列は、例の手に要る札と戻りうる札だけを見せる。
 * 先頭の0と計算違いの知らせは本番と同じ関数で出し直す。足し算が成り立つと本番のクリア演出を返し、それからは受け付けない。
 * 押す所の手がかりは、触る前の姿から例の手を順に打っていく途中でだけ付ける。判定の無い例は、打ち終えた手で起きたことか、
 * 今の盤面の桁の足し算を下に出す。
 * 音は本番と同じフックで鳴らす。
 * 盤面が触る前と違うかを例を並べる面に知らせ、最初の姿に戻すときは、面が例を作り直す。
 */
export function TouchableExample({
  example,
  initialNotesMode = false,
  initialSelection = null,
}: TouchableExampleProps) {
  const problem = getExampleProblem(example);
  const [puzzleState, setPuzzleState] = useState(() =>
    createExamplePuzzleState(example),
  );
  // 盤面は、運んだ札を離すと選びを解く知らせと札を入れる手を続けて送る。次の手を今の姿へ当てるため、姿を同時に持つ。
  const puzzleStateRef = useRef(puzzleState);
  const [notesMode, setNotesMode] = useState(initialNotesMode);
  const [selection, setSelection] =
    useState<FukumenzanSelection>(initialSelection);
  const [clearAnimationDone, setClearAnimationDone] = useState(false);
  const [operation, setOperation] = useState<FukumenzanOperation | null>(null);
  const reportChange = useReportHowToPlayExampleChange();
  const scopeRef = useRef<HTMLDivElement>(null);
  const solved = isFukumenzanSolved(problem, puzzleState);

  function apply(
    next: FukumenzanPuzzleState,
    type: FukumenzanOperation["type"],
  ): void {
    if (next === puzzleStateRef.current) {
      return;
    }
    puzzleStateRef.current = next;
    setPuzzleState(next);
    setOperation((current) => ({ id: (current?.id ?? 0) + 1, type }));
    reportChange(notesMode || isExampleChanged(example, next));
  }

  function toggleNotesMode() {
    const next = !notesMode;
    setNotesMode(next);
    reportChange(next || isExampleChanged(example, puzzleStateRef.current));
  }

  const input = useFukumenzanInput({
    puzzleState,
    interactionDisabled: solved,
    notesMode,
    selection,
    onSelectionChange: setSelection,
    onPlaceDigit(letter: number, digit: FukumenzanDigit) {
      apply(
        placeFukumenzanDigit(puzzleStateRef.current, letter, digit),
        "placed",
      );
    },
    onReturnDigit(letter: number) {
      apply(returnFukumenzanDigit(puzzleStateRef.current, letter), "returned");
    },
    onToggleCandidate(letter: number, digit: FukumenzanDigit) {
      const next = toggleFukumenzanCandidate(
        puzzleStateRef.current,
        letter,
        digit,
      );
      apply(next, getFukumenzanCandidateOperationType(next, letter, digit));
    },
    dropScopeRef: scopeRef,
  });

  const clearing = solved && !clearAnimationDone;
  useFukumenzanSoundEffects(
    operation,
    !solved ? "playing" : clearing ? "clearing" : "result",
    problem.result.length,
  );

  const completeClearAnimation = useCallback(() => {
    setClearAnimationDone(true);
  }, []);

  const exampleInput: FukumenzanExampleInput = {
    selection: input.selection,
    drag: input.drag,
    notesMode,
  };
  const hint = solved
    ? null
    : findExampleHint(example, puzzleState, exampleInput);
  const showsCards = example.shownDigits.length > 0;

  return (
    <HowToPlayExample
      figure={
        <div
          ref={scopeRef}
          {...gridNudgeTargetAttributes}
          className={cn(
            exampleFigureClassName,
            gridNudgeClassName,
            !showsCards && cardlessExampleClassName,
          )}
          style={exampleFigureStyle}
        >
          <div
            {...getExampleEquationAttributes(problem)}
            className="[container-type:size]"
            style={getExampleEquationStyle(problem)}
          >
            <FukumenzanEquationBoard
              problem={problem}
              letters={listFukumenzanLetters(problem)}
              puzzleState={puzzleState}
              leadingZeroLetters={listFukumenzanLeadingZeroLetters(
                problem,
                puzzleState,
              )}
              miscalculatedColumns={listFukumenzanMiscalculatedColumns(
                problem,
                puzzleState,
              )}
              selection={input.selection}
              drag={input.drag}
              clearing={clearing}
              interactionDisabled={solved}
              getLetterHandlers={input.getLetterHandlers}
              onClearAnimationComplete={completeClearAnimation}
              hint={
                // 運んだ札が落とし先の文字に重なっている間は、文字の輪郭が落とし先を示すので、手がかりを重ねない。
                hint?.kind === "letter" &&
                input.drag?.overLetter !==
                  getExampleLetterIndex(problem, hint.letter)
                  ? {
                      letter: getExampleLetterIndex(problem, hint.letter),
                      content:
                        puzzleState.placedDigits[
                          getExampleLetterIndex(problem, hint.letter)
                        ] === null
                          ? emptyLetterHint
                          : placedLetterHint,
                    }
                  : null
              }
              scrollLock="placed-letters"
            />
          </div>
          {example.notesToggle ? (
            // 本番の入力の段と同じメモの切り替え。本番と同じく、式の幅を2つに分けた右の欄で、札の並びの上に置く。
            <div
              className="grid grid-cols-2 *:col-start-2"
              style={{ width: getExampleEquationStyle(problem).width }}
              {...fukumenzanSelectionKeeperAttributes}
            >
              <PlayActionButton
                icon={<Pencil />}
                tone={fukumenzanToneClassNames.notesToggle}
                label={FUKUMENZAN_INPUT_LABELS.notes}
                active={notesMode}
                disabled={solved}
                overlay={hint?.kind === "notes" ? notesHint : undefined}
                onClick={toggleNotesMode}
              />
            </div>
          ) : null}
          {showsCards ? (
            <FukumenzanCardRow
              puzzleState={puzzleState}
              selection={input.selection}
              drag={input.drag}
              interactionDisabled={solved}
              notesMode={notesMode}
              getCardHandlers={input.getCardHandlers}
              getEmptySlotHandlers={input.getEmptySlotHandlers}
              hint={
                hint?.kind === "card"
                  ? {
                      digit: hint.digit,
                      content: renderCardHint(
                        getCardHintPointer(puzzleState, hint.digit),
                      ),
                    }
                  : null
              }
              shownDigits={example.shownDigits}
              scrollLock="cards"
              layout="example"
            />
          ) : null}
          {input.drag && (
            <FukumenzanDraggedCard drag={input.drag} size="compact" />
          )}
        </div>
      }
      caption={renderCaption(example, problem, puzzleState, exampleInput)}
    />
  );
}
