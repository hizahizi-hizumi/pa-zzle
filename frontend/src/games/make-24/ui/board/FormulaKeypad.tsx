import { useOverlappingTouchTap } from "@/components/touch-tap";
import type { Make24FormulaInput } from "@/games/make-24/play/formula-writing";
import {
  isSameMake24FormulaToken,
  listUsedMake24CardIndexes,
  type Make24Formula,
  type Make24FormulaToken,
} from "@/games/make-24/puzzle/formula";
import {
  make24OperatorSymbols,
  make24Operators,
} from "@/games/make-24/puzzle/operator";
import { FormulaKey } from "@/games/make-24/ui/board/FormulaKeypad/FormulaKey";
import type { FormulaCue } from "@/games/make-24/ui/board/formula-cue";
import { make24OperatorNames } from "@/games/make-24/ui/board/formula-names";

type FormulaKeypadProps = {
  numbers: readonly number[];
  formula: Make24Formula;
  pendingDigits: string | null;
  /** 24ができた後か。できた式だけを見せるため、ボタンを消す。 */
  cleared: boolean;
  interactionDisabled: boolean;
  allowsScroll?: boolean;
  cue?: FormulaCue | null;
  onInput: (input: Make24FormulaInput) => void;
};

const caretMoves = [
  { label: "入力位置を左へ", step: -1 },
  { label: "入力位置を右へ", step: 1 },
] as const;

const keyGridClassName =
  "grid grid-cols-4 pt-(--border-width-play-rule) pl-(--border-width-play-rule)";

export function FormulaKeypad({
  numbers,
  formula,
  pendingDigits,
  cleared,
  interactionDisabled,
  allowsScroll,
  cue = null,
  onInput,
}: FormulaKeypadProps) {
  const { getTapHandlers } = useOverlappingTouchTap();
  const usedIndexes = listUsedMake24CardIndexes(formula.tokens);

  function sendInput(input: Make24FormulaInput): void {
    if (!interactionDisabled) {
      onInput(input);
    }
  }

  /** 字を入れるボタンに共通の、押したときの働きと印。 */
  function getInsertKeyProps(token: Make24FormulaToken) {
    const cued =
      cue?.edit.type === "insert" &&
      isSameMake24FormulaToken(cue.edit.token, token);
    return {
      interactionDisabled,
      allowsScroll,
      cue: cued ? cue.content : null,
      tapHandlers: getTapHandlers(() => sendInput({ type: "insert", token })),
    };
  }

  return (
    <div
      data-clear="vanish"
      inert={cleared}
      className="relative flex w-full flex-col gap-play-groups group-data-cleared/clear:opacity-0"
    >
      {/* 式の場所を指で押せない読み上げの操作のため。見える止まり先が無いので、Tab では止めない。 */}
      <fieldset aria-label="入力位置" className="sr-only">
        {caretMoves.map(({ label, step }) => (
          <button
            key={label}
            type="button"
            tabIndex={-1}
            aria-disabled={interactionDisabled}
            onClick={() =>
              sendInput({ type: "move-caret", caret: formula.caret + step })
            }
          >
            {label}
          </button>
        ))}
      </fieldset>
      <fieldset aria-label="数" className={keyGridClassName}>
        {numbers.map((value, cardIndex) => (
          <FormulaKey
            // 同じ値の数も別々のボタンで、並びは問題の間変わらない。
            // biome-ignore lint/suspicious/noArrayIndexKey: 並びの中の場所がボタンの同一性になる。
            key={cardIndex}
            label={String(value)}
            kind="number"
            unavailable={usedIndexes.includes(cardIndex)}
            {...getInsertKeyProps({
              kind: "number",
              cardIndex,
              value,
            })}
          >
            {value}
          </FormulaKey>
        ))}
      </fieldset>
      <fieldset aria-label="記号" className={keyGridClassName}>
        {make24Operators.map((operator) => (
          <FormulaKey
            key={operator}
            label={make24OperatorNames[operator]}
            kind="operator"
            {...getInsertKeyProps({ kind: "operator", operator })}
          >
            {make24OperatorSymbols[operator]}
          </FormulaKey>
        ))}
        <FormulaKey
          label="かっこを開く"
          kind="parenthesis"
          {...getInsertKeyProps({ kind: "open" })}
        >
          (
        </FormulaKey>
        <FormulaKey
          label="かっこを閉じる"
          kind="parenthesis"
          {...getInsertKeyProps({ kind: "close" })}
        >
          )
        </FormulaKey>
        <FormulaKey
          label="1つ消す"
          kind="delete"
          unavailable={formula.caret === 0 && pendingDigits === null}
          interactionDisabled={interactionDisabled}
          allowsScroll={allowsScroll}
          cue={cue?.edit.type === "delete" ? cue.content : null}
          tapHandlers={getTapHandlers(() => sendInput({ type: "delete" }))}
        >
          1つ消す
        </FormulaKey>
      </fieldset>
    </div>
  );
}
