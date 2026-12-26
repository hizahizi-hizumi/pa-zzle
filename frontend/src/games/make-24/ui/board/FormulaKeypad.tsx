import { useLayoutEffect, useRef } from "react";
import { playPartStyles } from "@/components/play-part-styles";
import { useOverlappingTouchTap } from "@/components/touch-tap";
import type { Make24FormulaOperation } from "@/games/make-24/play/formula-operation";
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
import { showFormulaRefusal } from "@/games/make-24/ui/board/formula-refusal";
import { cn } from "@/lib/utils";

type FormulaKeypadProps = {
  numbers: readonly number[];
  formula: Make24Formula;
  pendingDigits: string | null;
  operation: Make24FormulaOperation | null;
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
  "grid grid-cols-4 pt-(--border-width-play-line) pl-(--border-width-play-line)";

export function FormulaKeypad({
  numbers,
  formula,
  pendingDigits,
  operation,
  cleared,
  interactionDisabled,
  allowsScroll,
  cue = null,
  onInput,
}: FormulaKeypadProps) {
  const { getTapHandlers } = useOverlappingTouchTap();
  const keypadRef = useRef<HTMLDivElement>(null);
  const pressedKeyIdRef = useRef<string | null>(null);
  const shownOperationIdRef = useRef(operation?.id ?? null);
  const usedIndexes = listUsedMake24CardIndexes(formula.tokens);

  // 断られたかは、式の状態を更新した後の描画で初めて分かる。キーで打った字には、押したボタンが無い。
  useLayoutEffect(() => {
    if (operation && shownOperationIdRef.current !== operation.id) {
      shownOperationIdRef.current = operation.id;
      if (operation.type === "refused" && pressedKeyIdRef.current !== null) {
        showFormulaRefusal(
          keypadRef.current?.querySelector(
            `[data-formula-key="${pressedKeyIdRef.current}"]`,
          ),
          "key",
        );
      }
      pressedKeyIdRef.current = null;
    }
  }, [operation]);

  function pressKey(keyId: string, input: Make24FormulaInput): void {
    pressedKeyIdRef.current = keyId;
    sendInput(input);
  }

  function sendInput(input: Make24FormulaInput): void {
    if (!interactionDisabled) {
      onInput(input);
    }
  }

  /** 字を入れるボタンに共通の、押したときの働きと印。 */
  function getInsertKeyProps(keyId: string, token: Make24FormulaToken) {
    const cued =
      cue?.edit.type === "insert" &&
      isSameMake24FormulaToken(cue.edit.token, token);
    return {
      keyId,
      interactionDisabled,
      allowsScroll,
      cue: cued ? cue.content : null,
      tapHandlers: getTapHandlers(() =>
        pressKey(keyId, { type: "insert", token }),
      ),
    };
  }

  return (
    <div
      ref={keypadRef}
      className={cn(
        "relative flex w-full flex-col gap-(--formula-key-row-gap) transition-[opacity,visibility] duration-(--duration-fast)",
        cleared && "invisible opacity-0",
      )}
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
      <fieldset
        aria-label="数"
        className={cn(keyGridClassName, playPartStyles.spentFace)}
      >
        {numbers.map((value, cardIndex) => (
          <FormulaKey
            // 同じ値の数も別々のボタンで、並びは問題の間変わらない。
            // biome-ignore lint/suspicious/noArrayIndexKey: 並びの中の場所がボタンの同一性になる。
            key={cardIndex}
            label={String(value)}
            kind="number"
            unavailable={usedIndexes.includes(cardIndex)}
            {...getInsertKeyProps(`number-${cardIndex}`, {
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
            {...getInsertKeyProps(operator, { kind: "operator", operator })}
          >
            {make24OperatorSymbols[operator]}
          </FormulaKey>
        ))}
        <FormulaKey
          label="かっこを開く"
          kind="parenthesis"
          {...getInsertKeyProps("open", { kind: "open" })}
        >
          (
        </FormulaKey>
        <FormulaKey
          label="かっこを閉じる"
          kind="parenthesis"
          {...getInsertKeyProps("close", { kind: "close" })}
        >
          )
        </FormulaKey>
        <FormulaKey
          keyId="delete"
          label="1つ消す"
          kind="delete"
          unavailable={formula.caret === 0 && pendingDigits === null}
          interactionDisabled={interactionDisabled}
          allowsScroll={allowsScroll}
          cue={cue?.edit.type === "delete" ? cue.content : null}
          tapHandlers={getTapHandlers(() =>
            pressKey("delete", { type: "delete" }),
          )}
        >
          1つ消す
        </FormulaKey>
      </fieldset>
    </div>
  );
}
