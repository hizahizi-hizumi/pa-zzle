import { useCallback, useState } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import { useHowToPlayExampleSelection } from "@/components/how-to-play-example-selection";
import type { Make24Selection } from "@/games/make-24/play/press";
import { isMake24Solved } from "@/games/make-24/puzzle/rules";
import {
  combineMake24Cards,
  type Make24Combination,
} from "@/games/make-24/puzzle/transitions";
import { Make24ClearAnimation } from "@/games/make-24/ui/board/clear/Make24ClearAnimation";
import { Make24Board } from "@/games/make-24/ui/board/Make24Board";
import { useMake24BoardInput } from "@/games/make-24/ui/board/use-make-24-board-input";
import {
  findMake24ExampleHint,
  judgeMake24Example,
} from "@/games/make-24/ui/Make24HowToPlayDialog/example-board";
import type { Make24HowToPlayExample } from "@/games/make-24/ui/Make24HowToPlayDialog/example-definitions";
import { exampleBoardClassName } from "@/games/make-24/ui/Make24HowToPlayDialog/figure-size";
import { PressHintOverlay } from "@/games/make-24/ui/Make24HowToPlayDialog/PressHintOverlay";
import { useMake24SoundEffects } from "@/games/make-24/ui/use-make-24-sound-effects";
import { cn } from "@/lib/utils";

type TouchableExampleProps = {
  example: Make24HowToPlayExample;
};

export function TouchableExample({ example }: TouchableExampleProps) {
  const [cards, setCards] = useState(example.cards);
  const [performed, setPerformed] = useState<readonly Make24Combination[]>([]);
  // 弾かれた後に選び直したかは、弾かれたときの選びと比べて分かる。
  const [refusedSelection, setRefusedSelection] =
    useState<Make24Selection | null>(null);
  const [clearAnimationDone, setClearAnimationDone] = useState(false);
  const reportChange = useReportHowToPlayExampleChange();
  const solved = isMake24Solved(cards);

  const input = useMake24BoardInput(cards, combine);
  const dividedByZero =
    refusedSelection !== null && input.selection === refusedSelection;

  function combine(combination: Make24Combination) {
    const result = combineMake24Cards(cards, combination);
    if (result.status === "combined") {
      setCards(result.cards);
      setPerformed([...performed, combination]);
      reportChange(true);
    } else if (result.status === "division-by-zero") {
      setRefusedSelection(input.selection);
    }
    return result;
  }

  // 例は解き終える問題ではないので、24になってもクリア音は鳴らさない。
  useMake24SoundEffects(input.operation, "playing");
  useHowToPlayExampleSelection(input.selection !== null, input.clearSelection);
  const finishClearAnimation = useCallback(
    () => setClearAnimationDone(true),
    [],
  );

  const hint = dividedByZero
    ? null
    : findMake24ExampleHint(example, performed, input.selection);
  const judgement = judgeMake24Example(example, {
    cards,
    performed,
    dividedByZero,
  });

  return (
    <HowToPlayExample
      figure={
        <div className={cn("relative", exampleBoardClassName)}>
          <Make24ClearAnimation
            active={solved && !clearAnimationDone}
            onComplete={finishClearAnimation}
          >
            <Make24Board
              label={example.label}
              cards={cards}
              selection={input.selection}
              operation={input.operation}
              completed={solved}
              interactionDisabled={solved}
              onPressCard={input.pressCard}
              onPressOperator={input.pressOperator}
            />
          </Make24ClearAnimation>
          {hint && <PressHintOverlay target={hint} cardCount={cards.length} />}
        </div>
      }
      caption={judgement ? <HowToPlayVerdict {...judgement} /> : undefined}
    />
  );
}
