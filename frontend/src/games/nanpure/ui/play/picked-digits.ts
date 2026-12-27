import type { NanpureCell, NanpureDigit } from "@/games/nanpure/puzzle/board";
import type { NanpureNotes } from "@/games/nanpure/session/session";

type NanpurePickedDigitsInput = {
  notesMode: boolean;
  /** 選んだマスに遊ぶ人が入れた数字。 */
  answer: NanpureCell;
  notes: NanpureNotes[number];
};

/** 選んだマスにもう入っていて、キーを選んだ面の色にする数字。 */
export function listNanpurePickedDigits({
  notesMode,
  answer,
  notes,
}: NanpurePickedDigitsInput): readonly NanpureDigit[] {
  if (notesMode) {
    return notes;
  }
  return answer === null ? [] : [answer];
}
