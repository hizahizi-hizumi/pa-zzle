import { isNonNegativeInteger, isRecordObject } from "@/lib/type-guards";

/**
 * 配り方を解き切る作業の量。速さの基準時間を配り方ごとに決めるために使い、難易度そのものは表さない。
 * - `extraMoveCount`: 問題集を作るときに見つけた解き筋で、52枚を組札へ運ぶ手のほかに打つ手の数。列から列へ動かして札を
 *   掘り出す手、山札の札を列へ置く手、組札の札を列へ戻す手と、戻した札をもう一度組札へ運ぶ手を数える。山札を押す手は数えない。
 *   解き筋は最短ではないが、どの配り方も同じ探し方で見つける（`generation/solution-workload.ts`）。
 */
export type SolitaireSolveWorkload = {
  extraMoveCount: number;
};

/** 記録など外部から読み戻した値が、作業の量として読めるかを確かめる。 */
export function isSolitaireSolveWorkload(
  value: unknown,
): value is SolitaireSolveWorkload {
  return isRecordObject(value) && isNonNegativeInteger(value.extraMoveCount);
}
