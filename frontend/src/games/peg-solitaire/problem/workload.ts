import {
  isNonNegativeInteger,
  isPositiveInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";

/**
 * `readPositionCount` は、目につくのに間違いの手を捨てるまでに、頭の中で見比べる並びの数。
 * 間違いになる所ごとの数を、始めから終わりまで足す。前に捨てたのと同じ手は、後の所では数えない。
 */
export type PegSolitaireWorkload = {
  pegCount: number;
  readPositionCount: number;
};

export function isPegSolitaireWorkload(
  value: unknown,
): value is PegSolitaireWorkload {
  return (
    isRecordObject(value) &&
    isPositiveInteger(value.pegCount) &&
    isNonNegativeInteger(value.readPositionCount)
  );
}
