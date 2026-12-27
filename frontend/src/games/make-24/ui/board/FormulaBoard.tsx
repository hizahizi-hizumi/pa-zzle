import type { Make24FormulaOperation } from "@/games/make-24/play/formula-operation";
import type { Make24FormulaInput } from "@/games/make-24/play/formula-writing";
import type { Make24Formula } from "@/games/make-24/puzzle/formula";
import { evaluateMake24Formula } from "@/games/make-24/puzzle/formula-reading";
import { FormulaKeypad } from "@/games/make-24/ui/board/FormulaKeypad";
import { FormulaPanel } from "@/games/make-24/ui/board/FormulaPanel";
import { FormulaStatusAnnouncement } from "@/games/make-24/ui/board/FormulaStatusAnnouncement";
import type {
  FormulaCue,
  FormulaHighlight,
} from "@/games/make-24/ui/board/formula-cue";

type FormulaBoardProps = {
  label: string;
  numbers: readonly number[];
  formula: Make24Formula;
  pendingDigits?: string | null;
  operation?: Make24FormulaOperation | null;
  cleared: boolean;
  interactionDisabled: boolean;
  allowsScroll?: boolean;
  caretBlinks?: boolean;
  cue?: FormulaCue | null;
  highlight?: FormulaHighlight | null;
  onInput: (input: Make24FormulaInput) => void;
};

/** 式の欄とボタンを1つにまとめた、チュートリアルと遊び方の盤面。 */
export function FormulaBoard({
  label,
  numbers,
  formula,
  pendingDigits = null,
  operation = null,
  cleared,
  interactionDisabled,
  allowsScroll,
  caretBlinks,
  cue,
  highlight,
  onInput,
}: FormulaBoardProps) {
  const evaluation = evaluateMake24Formula(formula);
  return (
    <div
      role="group"
      aria-label={label}
      className="flex w-full flex-col gap-(--formula-panel-gap)"
    >
      <FormulaPanel
        numbers={numbers}
        formula={formula}
        pendingDigits={pendingDigits}
        evaluation={evaluation}
        operation={operation}
        cleared={cleared}
        interactionDisabled={interactionDisabled}
        // ボタンの消えた空きを上下に分け、できた式を面の真ん中に置く。
        clearedShift="var(--formula-keypad-height) / 2"
        allowsScroll={allowsScroll}
        caretBlinks={caretBlinks}
        cue={cue}
        highlight={highlight}
        onInput={onInput}
      />
      <FormulaKeypad
        numbers={numbers}
        formula={formula}
        pendingDigits={pendingDigits}
        operation={operation}
        cleared={cleared}
        interactionDisabled={interactionDisabled}
        allowsScroll={allowsScroll}
        cue={cue}
        onInput={onInput}
      />
      <FormulaStatusAnnouncement
        formula={formula}
        evaluation={evaluation}
        operation={operation}
        cleared={cleared}
      />
    </div>
  );
}
