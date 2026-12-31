import { useCallback, useRef, useState } from "react";

import { BoardClearAnimation } from "@/components/BoardClearAnimation";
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
import { MemoButton } from "@/components/MemoButton";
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
  exampleRowStyle,
  getExampleEquationStyle,
  getExampleFigureAttributes,
} from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/figure-size";
import { useFukumenzanSoundEffects } from "@/games/fukumenzan/ui/use-fukumenzan-sound-effects";
import { cn } from "@/lib/utils";

const verdictLabels = {
  "leading-zero": { allowed: "できる", disallowed: "できない" },
  sum: { allowed: "合う", disallowed: "合わない" },
} as const satisfies Record<FukumenzanExampleVerdict, HowToPlayVerdictLabels>;

// 中央の文字を指で隠さない。マスはすき間なく並ぶので、枠は隣のマスにかからない内側に描く。
const emptyLetterHint = (
  <HowToPlayPressHint frame="inside" outline="square" pointer="inside-corner" />
);

// 札の数字・縁や隣の要素を指で隠さないため、枠だけを使う。枠は左上の元の文字にかからないよう、マスの縁に描く。
const placedLetterHint = (
  <HowToPlayPressHint frame="edge" outline="square" pointer="none" />
);

// ボタンの縁と紛れず、鉛筆の絵も隠さない位置にする。
const notesHint = (
  <HowToPlayPressHint
    frame="outside"
    outline="round"
    pointer="outside-corner"
  />
);

// 札を区切る線に手がかりの枠を重ねない。
function renderCardHint(pointer: HowToPlayPressHintPointer) {
  return <HowToPlayPressHint frame="inside" pointer={pointer} />;
}

// 札いっぱいの数字を指で隠さない。
function getCardHintPointer(
  puzzleState: FukumenzanPuzzleState,
  digit: FukumenzanDigit,
): HowToPlayPressHintPointer {
  return puzzleState.placedDigits.includes(digit) ? "center" : "outside-corner";
}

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
  initialNotesMode?: boolean;
  initialSelection?: FukumenzanSelection;
};

export function TouchableExample({
  example,
  initialNotesMode = false,
  initialSelection = null,
}: TouchableExampleProps) {
  const problem = getExampleProblem(example);
  const [puzzleState, setPuzzleState] = useState(() =>
    createExamplePuzzleState(example),
  );
  // 再描画を待たずに次の操作を受けても、直前の盤面に適用する。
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
          className={cn(
            exampleFigureClassName,
            exampleRowStyle,
            !showsCards && cardlessExampleClassName,
          )}
          {...getExampleFigureAttributes(problem, example.shownDigits.length)}
        >
          <div style={getExampleEquationStyle(problem)}>
            <BoardClearAnimation
              active={clearing}
              cleared={solved}
              onComplete={completeClearAnimation}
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
                interactionDisabled={solved}
                getLetterHandlers={input.getLetterHandlers}
                hint={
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
            </BoardClearAnimation>
          </div>
          {showsCards ? (
            <div style={exampleRowStyle}>
              <FukumenzanCardRow
                letters={listFukumenzanLetters(problem)}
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
                size="compact"
              />
            </div>
          ) : null}
          {example.notesToggle ? (
            <div className="flex justify-end" style={exampleRowStyle}>
              <div className="flex" {...fukumenzanSelectionKeeperAttributes}>
                <MemoButton
                  active={notesMode}
                  disabled={solved}
                  overlay={hint?.kind === "notes" ? notesHint : undefined}
                  onToggle={toggleNotesMode}
                />
              </div>
            </div>
          ) : null}
          {input.drag && <FukumenzanDraggedCard drag={input.drag} />}
        </div>
      }
      caption={renderCaption(example, problem, puzzleState, exampleInput)}
    />
  );
}
