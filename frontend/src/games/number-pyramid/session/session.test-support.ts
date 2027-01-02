import type { NumberPyramidDigit } from "@/games/number-pyramid/puzzle/number-entry";
import {
  eraseNumberPyramidSessionCell,
  inputNumberPyramidSessionDigit,
  type NumberPyramidSession,
  selectNumberPyramidSessionCell,
  undoNumberPyramidSession,
} from "@/games/number-pyramid/session/session";

export type NumberPyramidTestInput =
  | NumberPyramidDigit
  | "erase"
  | "undo"
  | { select: number };

/** 数字はいま選んでいるマスに入れる。 */
export function playNumberPyramidInputs(
  session: NumberPyramidSession,
  inputs: readonly NumberPyramidTestInput[],
  mode: "value" | "memo" = "value",
): NumberPyramidSession {
  return inputs.reduce<NumberPyramidSession>((current, input, index) => {
    if (input === "erase") {
      return eraseNumberPyramidSessionCell(current, 2_000 + index);
    }
    if (input === "undo") {
      return undoNumberPyramidSession(current);
    }
    return typeof input === "number"
      ? inputNumberPyramidSessionDigit(current, mode, input, 2_000 + index)
      : selectNumberPyramidSessionCell(current, input.select);
  }, session);
}
