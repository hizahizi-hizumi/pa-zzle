import type { Make24FormulaOperation } from "@/games/make-24/play/formula-operation";
import type { Make24Formula } from "@/games/make-24/puzzle/formula";
import type { Make24FormulaEvaluation } from "@/games/make-24/puzzle/formula-reading";
import {
  describeFormulaCaret,
  describeFormulaEvaluation,
  getFormulaTokenName,
} from "@/games/make-24/ui/formula/formula-names";

type FormulaStatusAnnouncementProps = {
  formula: Make24Formula;
  evaluation: Make24FormulaEvaluation;
  operation: Make24FormulaOperation | null;
  cleared: boolean;
};

function describeOperation(
  operation: Make24FormulaOperation,
  formula: Make24Formula,
): string {
  switch (operation.type) {
    case "inserted":
      return `${getFormulaTokenName(operation.token)}を入れた`;
    case "replaced":
      return `${getFormulaTokenName(operation.token)}に替えた`;
    case "deleted":
      return `${getFormulaTokenName(operation.token)}を消した`;
    case "digits-pending":
      return `${operation.digits}の続きを待っている`;
    case "digits-cancelled":
      return `打ちかけの${operation.digits}を取り消した`;
    case "caret-moved":
      return describeFormulaCaret(formula);
    case "refused":
      return "ここには入れられない";
  }
}

export function FormulaStatusAnnouncement({
  formula,
  evaluation,
  operation,
  cleared,
}: FormulaStatusAnnouncementProps) {
  function describe(): string {
    if (cleared) {
      return "24になった";
    }
    if (operation === null) {
      return "";
    }
    const text = describeOperation(operation, formula);
    const changesFormula =
      operation.type === "inserted" ||
      operation.type === "replaced" ||
      operation.type === "deleted";
    const evaluationText = changesFormula
      ? describeFormulaEvaluation(evaluation)
      : null;
    return evaluationText === null ? text : `${text}。${evaluationText}`;
  }

  return (
    <p role="status" className="sr-only">
      {/* 同じ文が続いても読み上げ直されるよう、操作ごとに文の要素を作り直す。 */}
      <span key={operation?.id}>{describe()}</span>
    </p>
  );
}
