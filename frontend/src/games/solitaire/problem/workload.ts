import { isNonNegativeInteger, isRecordObject } from "@/lib/type-guards";

export type SolitaireSolveWorkload = {
  extraMoveCount: number;
};

export function isSolitaireSolveWorkload(
  value: unknown,
): value is SolitaireSolveWorkload {
  return isRecordObject(value) && isNonNegativeInteger(value.extraMoveCount);
}
