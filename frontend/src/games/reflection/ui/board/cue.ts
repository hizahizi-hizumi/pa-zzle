import type { ReflectionPiece } from "@/games/reflection/puzzle/board";
import {
  isSameReflectionEntry,
  type ReflectionEntry,
} from "@/games/reflection/puzzle/laser";

export type ReflectionCueTarget =
  | { type: "cell"; cellIndex: number }
  | { type: "clue"; entry: ReflectionEntry }
  | { type: "stock"; piece: ReflectionPiece };

export type ReflectionCue =
  | {
      target: ReflectionCueTarget;
      kind: "mark";
      recallId: number | null;
      pointed: boolean;
    }
  | { target: ReflectionCueTarget; kind: "acknowledgement"; id: number }
  | { target: ReflectionCueTarget; kind: "spotlight" }
  | { target: ReflectionCueTarget; kind: "hint" };

export function isSameReflectionCueTarget(
  left: ReflectionCueTarget,
  right: ReflectionCueTarget,
): boolean {
  switch (left.type) {
    case "cell":
      return right.type === "cell" && left.cellIndex === right.cellIndex;
    case "clue":
      return (
        right.type === "clue" && isSameReflectionEntry(left.entry, right.entry)
      );
    case "stock":
      return right.type === "stock" && left.piece === right.piece;
  }
}

export function filterReflectionCues(
  cues: readonly ReflectionCue[],
  target: ReflectionCueTarget,
): ReflectionCue[] {
  return cues.filter((cue) => isSameReflectionCueTarget(cue.target, target));
}
