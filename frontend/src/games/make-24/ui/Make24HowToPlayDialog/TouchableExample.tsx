import { type KeyboardEvent, useCallback, useState } from "react";

import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayExample } from "@/components/HowToPlayExample";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import { useHowToPlayExampleSelection } from "@/components/how-to-play-example-selection";
import {
  type Make24Selection,
  selectUndoneMake24Card,
} from "@/games/make-24/play/press";
import type { Make24Cards } from "@/games/make-24/puzzle/cards";
import {
  isLastMake24CardLeft,
  isMake24Solved,
} from "@/games/make-24/puzzle/rules";
import {
  combineMake24Cards,
  type Make24Combination,
} from "@/games/make-24/puzzle/transitions";
import { Make24ClearAnimation } from "@/games/make-24/ui/board/clear/Make24ClearAnimation";
import { KeyTargetOverlay } from "@/games/make-24/ui/board/KeyTargetOverlay";
import { MAKE_24_UNDO_KEY } from "@/games/make-24/ui/board/keyboard-input";
import { Make24Board } from "@/games/make-24/ui/board/Make24Board";
import { Make24UndoPad } from "@/games/make-24/ui/board/Make24UndoPad";
import { useMake24BoardInput } from "@/games/make-24/ui/board/use-make-24-board-input";
import { undoWithMake24CardFocus } from "@/games/make-24/ui/board/use-make-24-keyboard";
import {
  describeMake24ExampleMove,
  findMake24ExampleHint,
  judgeMake24Example,
  listMake24PairEquations,
  type Make24ExampleAttempt,
} from "@/games/make-24/ui/Make24HowToPlayDialog/example-board";
import type { Make24HowToPlayExample } from "@/games/make-24/ui/Make24HowToPlayDialog/example-definitions";
import { exampleBoardClassName } from "@/games/make-24/ui/Make24HowToPlayDialog/figure-size";
import { useMake24SoundEffects } from "@/games/make-24/ui/use-make-24-sound-effects";
import { cn } from "@/lib/utils";

type TouchableExampleProps = {
  example: Make24HowToPlayExample;
};

const undoHint = (
  <HowToPlayPressHint
    frame="outside"
    outline="round"
    pointer="outside-corner"
    ground="light"
  />
);

function renderCaption(
  example: Make24HowToPlayExample,
  state: Parameters<typeof judgeMake24Example>[1],
) {
  if (example.caption === "outcome") {
    const { equation: shown } = describeMake24ExampleMove(
      example,
      state.attempt,
    );
    return (
      <HowToPlayCaptionLayers
        layers={listMake24PairEquations(example.cards).map((equation) => ({
          id: equation,
          shown: equation === shown,
          content: equation,
        }))}
      />
    );
  }
  const judgement = judgeMake24Example(example, state);
  return judgement ? <HowToPlayVerdict {...judgement} /> : undefined;
}

export function TouchableExample({ example }: TouchableExampleProps) {
  const [cards, setCards] = useState(example.cards);
  const [history, setHistory] = useState<readonly Make24Cards[]>(
    example.past?.history ?? [],
  );
  const [performed, setPerformed] = useState<readonly Make24Combination[]>(
    example.past?.performed ?? [],
  );
  const [attempt, setAttempt] = useState<Make24ExampleAttempt | null>(null);
  // 弾かれた後に選び直したかは、弾かれたときの選びと比べて分かる。
  const [refusedSelection, setRefusedSelection] =
    useState<Make24Selection | null>(null);
  const [clearAnimationDone, setClearAnimationDone] = useState(false);
  const reportChange = useReportHowToPlayExampleChange();
  const solved = isMake24Solved(cards);
  const canUndo = example.past !== undefined && history.length > 0 && !solved;

  const input = useMake24BoardInput(cards, combine, example.initialSelection);
  const { selection } = input;
  const dividedByZero =
    refusedSelection !== null && selection === refusedSelection;

  function combine(combination: Make24Combination) {
    const result = combineMake24Cards(cards, combination);
    setAttempt({ cards, combination });
    if (result.status === "combined") {
      setCards(result.cards);
      setHistory([...history, cards]);
      setPerformed([...performed, combination]);
      reportChange(true);
    } else if (result.status === "division-by-zero") {
      setRefusedSelection(selection);
    }
    return result;
  }

  function undo() {
    const previous = history.at(-1);
    if (previous === undefined) {
      return;
    }
    input.reset(selectUndoneMake24Card(cards, previous));
    setCards(previous);
    setHistory(history.slice(0, -1));
    setPerformed(performed.slice(0, -1));
    setAttempt(null);
    reportChange(true);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === MAKE_24_UNDO_KEY && canUndo) {
      event.preventDefault();
      undoWithMake24CardFocus(event.currentTarget, undo);
    }
  }

  // 例は解き終える問題ではないので、24になってもクリア音は鳴らさない。
  useMake24SoundEffects(input.operation, "playing");
  // 例が最初から選んでおいた数は、Escape で解く相手にせず、そのまま遊び方を閉じられるようにする。
  useHowToPlayExampleSelection(
    selection !== null && selection !== example.initialSelection,
    input.clearSelection,
  );
  const finishClearAnimation = useCallback(
    () => setClearAnimationDone(true),
    [],
  );

  const hint = dividedByZero
    ? null
    : findMake24ExampleHint(example, { cards, performed, selection });

  return (
    <HowToPlayExample
      figure={
        <div
          onKeyDown={handleKeyDown}
          className={cn(
            "flex flex-col items-center gap-5",
            exampleBoardClassName,
          )}
        >
          <div className="relative w-full">
            <Make24ClearAnimation
              active={solved && !clearAnimationDone}
              onComplete={finishClearAnimation}
            >
              <Make24Board
                label={example.label}
                cards={cards}
                selection={selection}
                operation={input.operation}
                completed={solved}
                interactionDisabled={solved}
                onPressCard={input.pressCard}
                onPressOperator={input.pressOperator}
              />
            </Make24ClearAnimation>
            {hint && hint.kind !== "undo" && (
              <KeyTargetOverlay target={hint} cardPlaceCount={cards.length}>
                {/* 数と式と記号を隠さないよう、指は角の外へ出す。 */}
                <HowToPlayPressHint
                  frame="outside"
                  outline="slightly-rounded"
                  pointer="outside-corner"
                  ground={hint.kind === "card" ? "dark" : "light"}
                />
              </KeyTargetOverlay>
            )}
          </div>
          {example.past && (
            <div className="relative">
              <Make24UndoPad
                canUndo={canUndo}
                onlyWayForward={!solved && isLastMake24CardLeft(cards)}
                operation={input.operation}
                onUndo={undo}
              />
              {hint?.kind === "undo" && undoHint}
            </div>
          )}
        </div>
      }
      caption={renderCaption(example, { cards, attempt, dividedByZero })}
    />
  );
}
