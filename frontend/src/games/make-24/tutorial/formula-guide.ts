import {
  editMake24Formula,
  insertMake24FormulaToken,
  listUsedMake24CardIndexes,
  type Make24Formula,
  type Make24FormulaEdit,
  type Make24FormulaToken,
  readsSameMake24FormulaToken,
} from "@/games/make-24/puzzle/formula";

/** 今の式が、左から見て目指す式と初めて違う所。目指す式になっていれば `null` を返す。 */
export function findMake24FormulaGap(
  tokens: readonly Make24FormulaToken[],
  goal: readonly Make24FormulaToken[],
): number | null {
  const mismatch = tokens.findIndex((token, index) => {
    const goalToken = goal[index];
    return !goalToken || !readsSameMake24FormulaToken(token, goalToken);
  });
  const gap = mismatch === -1 ? tokens.length : mismatch;
  return gap === goal.length && tokens.length === goal.length ? null : gap;
}

/** 目指す字を今の式に入れるときの字。同じ値の数が式に入っていれば、残っているほうの数にする。 */
function pickUnusedToken(
  tokens: readonly Make24FormulaToken[],
  goal: readonly Make24FormulaToken[],
  wanted: Make24FormulaToken,
): Make24FormulaToken {
  const usedIndexes = listUsedMake24CardIndexes(tokens);
  return (
    goal.find(
      (token) =>
        token.kind === "number" &&
        readsSameMake24FormulaToken(token, wanted) &&
        !usedIndexes.includes(token.cardIndex),
    ) ?? wanted
  );
}

function moveCaretFirst(
  formula: Make24Formula,
  caret: number,
  edit: Make24FormulaEdit,
): Make24FormulaEdit {
  return formula.caret === caret ? edit : { type: "move-caret", caret };
}

/** 今の式を、左から順に目指す式へ近づける次の1回。目指す式になっていれば `null` を返す。 */
export function findNextMake24FormulaEdit(
  formula: Make24Formula,
  goal: readonly Make24FormulaToken[],
): Make24FormulaEdit | null {
  const { tokens, caret } = formula;
  const index = findMake24FormulaGap(tokens, goal);
  if (index === null) {
    return null;
  }
  const written = tokens[index];
  const wanted = goal[index];
  if (!wanted) {
    return moveCaretFirst(formula, index + 1, { type: "delete" });
  }

  const token = pickUnusedToken(tokens, goal, wanted);
  const insertion: Make24FormulaEdit = { type: "insert", token };
  if (written?.kind === "operator" && wanted.kind === "operator") {
    return caret === index
      ? insertion
      : moveCaretFirst(formula, index + 1, insertion);
  }
  const insertable =
    insertMake24FormulaToken({ tokens, caret: index }, token).status ===
    "inserted";
  return written && !insertable
    ? moveCaretFirst(formula, index + 1, { type: "delete" })
    : moveCaretFirst(formula, index, insertion);
}

export function countMake24FormulaEdits(
  formula: Make24Formula,
  goal: readonly Make24FormulaToken[],
): number {
  let count = 0;
  let current = formula;
  let edit = findNextMake24FormulaEdit(current, goal);
  while (edit) {
    current = editMake24Formula(current, edit);
    count += 1;
    edit = findNextMake24FormulaEdit(current, goal);
  }
  return count;
}
