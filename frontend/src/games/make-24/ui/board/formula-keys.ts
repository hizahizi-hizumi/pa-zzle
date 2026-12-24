import type { Make24FormulaInput } from "@/games/make-24/play/formula-writing";
import type { Make24FormulaToken } from "@/games/make-24/puzzle/formula";
import {
  type Make24Operator,
  make24Operators,
} from "@/games/make-24/puzzle/operator";

export const make24OperatorKeys = {
  add: "+",
  subtract: "-",
  multiply: "*",
  divide: "/",
} as const satisfies Record<Make24Operator, string>;

type FormulaKeyPress = Pick<
  KeyboardEvent,
  "key" | "altKey" | "ctrlKey" | "metaKey" | "repeat"
>;

const caretSteps: Partial<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
};

function findSymbol(key: string): Make24FormulaToken | null {
  if (key === "(") {
    return { kind: "open" };
  }
  if (key === ")") {
    return { kind: "close" };
  }
  const operator = make24Operators.find(
    (candidate) => make24OperatorKeys[candidate] === key,
  );
  return operator ? { kind: "operator", operator } : null;
}

/** キー1回分の入力。式を書くキーでなければ `null` を返す。 */
export function findFormulaInputByKey(
  { key, altKey, ctrlKey, metaKey, repeat }: FormulaKeyPress,
  caret: number,
): Make24FormulaInput | null {
  // 記号の + と * とかっこは Shift と一緒に打つ配列があるので、Shift は除かない。
  if (altKey || ctrlKey || metaKey) {
    return null;
  }
  const step = caretSteps[key];
  if (step !== undefined) {
    return { type: "move-caret", caret: caret + step };
  }
  if (key === "Backspace") {
    return { type: "delete" };
  }
  if (repeat) {
    return null;
  }
  const token = findSymbol(key);
  if (token) {
    return { type: "insert", token };
  }
  return /^[0-9]$/.test(key) ? { type: "type-digit", digit: key } : null;
}
