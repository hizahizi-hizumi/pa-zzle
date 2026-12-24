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

export function findMake24OperatorByKey(key: string): Make24Operator | null {
  return (
    make24Operators.find((operator) => make24OperatorKeys[operator] === key) ??
    null
  );
}

export function findFormulaSymbolByKey(key: string): Make24FormulaToken | null {
  if (key === "(") {
    return { kind: "open" };
  }
  if (key === ")") {
    return { kind: "close" };
  }
  const operator = findMake24OperatorByKey(key);
  return operator && { kind: "operator", operator };
}
