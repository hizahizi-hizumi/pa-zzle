import { isPositiveInteger, isRecordObject } from "@pa-zzle/shared/type-guards";

/** `expectedMisplacementCount` は、手当たりしだいに置く人が、最後まで埋まらない置き方をしてしまう枚数の見込み。 */
export type TangramWorkload = { expectedMisplacementCount: number };

export function isTangramWorkload(value: unknown): value is TangramWorkload {
  return (
    isRecordObject(value) && isPositiveInteger(value.expectedMisplacementCount)
  );
}
