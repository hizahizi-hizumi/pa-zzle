import { useState } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { useHowToPlayExampleSelection } from "@/components/how-to-play-example-selection";
import { createMake24Cards } from "@/games/make-24/puzzle/cards";
import {
  combineMake24Cards,
  type Make24Combination,
} from "@/games/make-24/puzzle/transitions";
import { Make24Board } from "@/games/make-24/ui/board/Make24Board";
import { useMake24BoardInput } from "@/games/make-24/ui/board/use-make-24-board-input";
import { useMake24SoundEffects } from "@/games/make-24/ui/use-make-24-sound-effects";

type TouchableExampleProps = {
  numbers: readonly number[];
};

export function TouchableExample({ numbers }: TouchableExampleProps) {
  const [cards, setCards] = useState(() => createMake24Cards(numbers));
  const reportChange = useReportHowToPlayExampleChange();

  function combine(combination: Make24Combination) {
    const result = combineMake24Cards(cards, combination);
    if (result.status === "combined") {
      setCards(result.cards);
      reportChange(true);
    }
    return result;
  }

  const input = useMake24BoardInput(cards, combine);
  useMake24SoundEffects(input.operation, "playing");
  useHowToPlayExampleSelection(input.selection !== null, input.clearSelection);

  return (
    <HowToPlayExample
      figure={
        <div className="w-72">
          <Make24Board
            label={`${numbers.join("・")}の例`}
            cards={cards}
            selection={input.selection}
            operation={input.operation}
            completed={false}
            interactionDisabled={false}
            onPressCard={input.pressCard}
            onPressOperator={input.pressOperator}
          />
        </div>
      }
    />
  );
}
