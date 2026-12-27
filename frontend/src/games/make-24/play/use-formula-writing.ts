import { useCallback, useState } from "react";

import {
  getPendingMake24Digits,
  type Make24DigitTyping,
} from "@/games/make-24/play/digit-typing";
import type { Make24FormulaOperation } from "@/games/make-24/play/formula-operation";
import {
  type Make24FormulaInput,
  writeMake24Formula,
} from "@/games/make-24/play/formula-writing";
import type { Make24Formula } from "@/games/make-24/puzzle/formula";

type FormulaWriting = {
  pendingDigits: string | null;
  operation: Make24FormulaOperation | null;
  write: (input: Make24FormulaInput) => void;
  reset: () => void;
};

/**
 * プレイとして残さない式（チュートリアルと遊び方の例）を、本番と同じ押し方で書く。
 * `acceptFormula` が `false` を返した式は受け付けず、続きを打てば変わる数字だけを打ちかけとして残す。
 */
export function useFormulaWriting(
  numbers: readonly number[],
  formula: Make24Formula,
  acceptFormula: (formula: Make24Formula) => boolean,
): FormulaWriting {
  const [digitTyping, setDigitTyping] = useState<Make24DigitTyping | null>(
    null,
  );
  const [operation, setOperation] = useState<Make24FormulaOperation | null>(
    null,
  );

  function write(input: Make24FormulaInput): void {
    const written = writeMake24Formula(
      numbers,
      { formula, digitTyping },
      input,
    );
    if (written === null) {
      return;
    }
    const id = (operation?.id ?? 0) + 1;
    if (written.formula === formula || acceptFormula(written.formula)) {
      setDigitTyping(written.digitTyping);
      setOperation({ id, ...written.operation });
    } else if (written.digitTyping) {
      const { digits } = written.digitTyping;
      setDigitTyping(written.digitTyping);
      setOperation({ id, type: "digits-pending", digits });
    }
  }

  const reset = useCallback(() => {
    setDigitTyping(null);
    setOperation(null);
  }, []);

  return {
    pendingDigits: getPendingMake24Digits(formula, digitTyping),
    operation,
    write,
    reset,
  };
}
