import type { Make24Card } from "@/games/make-24/puzzle/cards";
import { formatMake24Expression } from "@/games/make-24/puzzle/expression";
import { formatMake24RationalName } from "@/games/make-24/ui/formula/formula-names";

export function formatMake24CardName({
  value,
  expression,
}: Make24Card): string {
  const valueName = formatMake24RationalName(value);
  return expression.kind === "number"
    ? valueName
    : `${valueName}、${formatMake24Expression(expression)}`;
}
