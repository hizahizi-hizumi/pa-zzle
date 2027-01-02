import { RuleSwap } from "@/components/RuleSwap";
import type { NanpureCell, NanpureDigit } from "@/games/nanpure/puzzle/board";
import type { NanpureNotes } from "@/games/nanpure/session/session";
import {
  NanpureCellNotes,
  type NanpureCellNotesSize,
} from "@/games/nanpure/ui/board/NanpureCellNotes";
import { getNanpureWrongEntryClassName } from "@/games/nanpure/ui/board/nanpure-cell-tone";
import { cn } from "@/lib/utils";

type NanpureCellFaceProps = {
  value: NanpureCell;
  clue: boolean;
  notes: NanpureNotes[number];
  selectedValue: NanpureDigit | null;
  selected: boolean;
  conflict: boolean;
  mistake: boolean;
  size: NanpureCellNotesSize;
};

/** 数字のまわりの余白。境目が余白だけを通る間を省き、押すとすぐに数字が現れ始めるようにする。 */
const DIGIT_INSET = { x: 0.31, y: 0.25 };
const FACE_INSET = { x: 0, y: 0 };

/** マスの中の数字かメモ。替わるときは、境目が1回通って新しい数字になる。 */
export function NanpureCellFace({
  value,
  clue,
  notes,
  selectedValue,
  selected,
  conflict,
  mistake,
  size,
}: NanpureCellFaceProps) {
  const shown = {
    value,
    notes,
    wrongClassName: clue
      ? undefined
      : getNanpureWrongEntryClassName({ selected, mistake, conflict }),
  };

  return (
    <RuleSwap
      swapKey={`${value ?? "notes"}`}
      value={shown}
      getInset={(face) =>
        face.wrongClassName !== undefined ||
        (face.value === null && face.notes.length > 0)
          ? FACE_INSET
          : DIGIT_INSET
      }
    >
      {(face) => (
        <span
          className={cn(
            "flex size-full items-center justify-center",
            face.wrongClassName,
          )}
        >
          {face.value !== null ? (
            <span
              data-nanpure-digit={clue ? "clue" : "entered"}
              data-nanpure-mistake={mistake || undefined}
              // 完成したら、最初からある数字も入れた数字と同じ字にする。
              className={cn(
                clue &&
                  "group-data-cleared/clear:font-medium group-data-cleared/clear:text-play-own",
              )}
            >
              {face.value}
            </span>
          ) : (
            <NanpureCellNotes
              notes={face.notes}
              selectedValue={selectedValue}
              size={size}
            />
          )}
        </span>
      )}
    </RuleSwap>
  );
}
