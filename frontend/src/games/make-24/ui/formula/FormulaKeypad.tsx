import { Delete } from "lucide-react";

import { useOverlappingTouchTap } from "@/components/touch-tap";
import {
  listUsedMake24CardIndexes,
  type Make24Formula,
  type Make24FormulaToken,
} from "@/games/make-24/puzzle/formula";
import {
  make24OperatorSymbols,
  make24Operators,
} from "@/games/make-24/puzzle/operator";
import { FormulaKey } from "@/games/make-24/ui/formula/FormulaKey";
import { make24OperatorNames } from "@/games/make-24/ui/formula/formula-names";

type FormulaKeypadProps = {
  numbers: readonly number[];
  formula: Make24Formula;
  pendingDigits: string | null;
  onInsertToken: (token: Make24FormulaToken) => void;
  onDeleteToken: () => void;
  onMoveCaret: (caret: number) => void;
};

const caretMoves = [
  { label: "入力位置を左へ", step: -1 },
  { label: "入力位置を右へ", step: 1 },
] as const;

export function FormulaKeypad({
  numbers,
  formula,
  pendingDigits,
  onInsertToken,
  onDeleteToken,
  onMoveCaret,
}: FormulaKeypadProps) {
  const { getTapHandlers } = useOverlappingTouchTap();
  const usedIndexes = listUsedMake24CardIndexes(formula.tokens);

  return (
    <footer className="relative mx-auto flex w-full max-w-lg shrink-0 flex-col gap-2 px-3 pt-2 pb-3">
      {/* 式の場所を指で押せない読み上げの操作のため。見える止まり先が無いので、Tab では止めない。 */}
      <fieldset aria-label="入力位置" className="sr-only">
        {caretMoves.map(({ label, step }) => (
          <button
            key={label}
            type="button"
            tabIndex={-1}
            onClick={() => onMoveCaret(formula.caret + step)}
          >
            {label}
          </button>
        ))}
      </fieldset>
      <fieldset aria-label="数" className="flex gap-2">
        {numbers.map((value, cardIndex) => (
          <FormulaKey
            // 同じ値の数も別々のボタンで、並びは問題の間変わらない。
            // biome-ignore lint/suspicious/noArrayIndexKey: 並びの中の場所がボタンの同一性になる。
            key={cardIndex}
            label={String(value)}
            kind="number"
            unavailable={usedIndexes.includes(cardIndex)}
            tapHandlers={getTapHandlers(() =>
              onInsertToken({ kind: "number", cardIndex, value }),
            )}
          >
            {value}
          </FormulaKey>
        ))}
      </fieldset>
      <fieldset aria-label="記号" className="flex gap-1.5">
        {make24Operators.map((operator) => (
          <FormulaKey
            key={operator}
            label={make24OperatorNames[operator]}
            kind="operator"
            tapHandlers={getTapHandlers(() =>
              onInsertToken({ kind: "operator", operator }),
            )}
          >
            {make24OperatorSymbols[operator]}
          </FormulaKey>
        ))}
        <FormulaKey
          label="かっこを開く"
          kind="operator"
          tapHandlers={getTapHandlers(() => onInsertToken({ kind: "open" }))}
        >
          (
        </FormulaKey>
        <FormulaKey
          label="かっこを閉じる"
          kind="operator"
          tapHandlers={getTapHandlers(() => onInsertToken({ kind: "close" }))}
        >
          )
        </FormulaKey>
        <FormulaKey
          label="1つ消す"
          kind="delete"
          unavailable={formula.caret === 0 && pendingDigits === null}
          tapHandlers={getTapHandlers(onDeleteToken)}
        >
          <Delete aria-hidden="true" className="size-6" />
        </FormulaKey>
      </fieldset>
    </footer>
  );
}
