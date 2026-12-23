import { useMemo, useRef, useState } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { useHowToPlayExampleSelection } from "@/components/how-to-play-example-selection";
import {
  type Make24Selection,
  pressMake24Card,
  pressMake24Operator,
  selectCombinedMake24Card,
} from "@/games/make-24/play/selection";
import type { Make24Operation } from "@/games/make-24/play/use-make-24-play";
import { createMake24Cards } from "@/games/make-24/puzzle/cards";
import {
  combineMake24Cards,
  type Make24Combination,
} from "@/games/make-24/puzzle/transitions";
import { Make24Board } from "@/games/make-24/ui/board/Make24Board";

type TouchableExampleProps = {
  numbers: readonly number[];
};

export function TouchableExample({ numbers }: TouchableExampleProps) {
  const initialCards = useMemo(() => createMake24Cards(numbers), [numbers]);
  const [cards, setCards] = useState(initialCards);
  const [selection, setSelection] = useState<Make24Selection | null>(null);
  const [operation, setOperation] = useState<Make24Operation | null>(null);
  const operationIdRef = useRef(0);
  const reportChange = useReportHowToPlayExampleChange();
  useHowToPlayExampleSelection(selection !== null, () => setSelection(null));

  function combine(combination: Make24Combination): void {
    const result = combineMake24Cards(cards, combination);
    if (result.status === "ignored") {
      return;
    }
    const cardIndex = combination.secondIndex;
    operationIdRef.current += 1;
    setOperation({
      id: operationIdRef.current,
      type: result.status,
      cardIndex,
    });
    if (result.status === "combined") {
      setCards(result.cards);
      setSelection(selectCombinedMake24Card(result.cards, cardIndex));
      reportChange(true);
    }
  }

  function handlePressCard(cardIndex: number): void {
    const press = pressMake24Card(cards, selection, cardIndex);
    if (press.type === "combine") {
      combine(press.combination);
    } else {
      setSelection(press.selection);
    }
  }

  return (
    <HowToPlayExample
      figure={
        <div className="w-60">
          <Make24Board
            label={`${numbers.join("・")}の例`}
            cards={cards}
            selection={selection}
            operation={operation}
            completed={false}
            interactionDisabled={false}
            onPressCard={handlePressCard}
            onPressOperator={(operator) =>
              setSelection(pressMake24Operator(selection, operator))
            }
          />
        </div>
      }
    />
  );
}
