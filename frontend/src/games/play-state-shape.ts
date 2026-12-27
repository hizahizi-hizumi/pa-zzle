import { isRecordObject } from "@pa-zzle/shared/type-guards";

/**
 * JSON から読んだ値が、見本の持つ項目をすべて同じ種類の値で持つか。
 * 見本が `null` の所と空の配列の中身は、見本から種類が分からないので、どの値も受け入れる。
 */
export function matchesShapeOf(sample: unknown, value: unknown): boolean {
  if (sample === null) return value !== undefined;
  if (Array.isArray(sample)) {
    return (
      Array.isArray(value) &&
      (sample.length === 0 ||
        value.every((item) =>
          sample.some((sampleItem) => matchesShapeOf(sampleItem, item)),
        ))
    );
  }
  if (isRecordObject(sample)) {
    return (
      isRecordObject(value) &&
      Object.entries(sample).every(([key, sampleItem]) =>
        matchesShapeOf(sampleItem, value[key]),
      )
    );
  }
  return typeof value === typeof sample;
}
