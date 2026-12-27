import type { ProblemIdentity } from "@pa-zzle/shared/problem-id";
import { isNonEmptyString, isRecordObject } from "@pa-zzle/shared/type-guards";
import type { ProblemSeed } from "@/games/problem-seed";

export type RecordedProblemIdentity<
  RecordedConditions extends object = object,
> = {
  generatorVersion: string;
  seed: ProblemSeed;
  conditions: Readonly<Record<string, unknown>> & Readonly<RecordedConditions>;
};

export type CurrentProblemIdentity<Identity extends ProblemIdentity> = {
  generatorVersion: string;
  isProblemIdentity: (value: unknown) => value is Identity;
};

export function isRecordedProblemIdentity<Identity extends ProblemIdentity>(
  value: unknown,
  current: CurrentProblemIdentity<Identity>,
): value is RecordedProblemIdentity {
  if (!isRecordObject(value) || !isRecordObject(value.conditions)) {
    return false;
  }

  if (value.generatorVersion === current.generatorVersion) {
    return current.isProblemIdentity(value);
  }
  return (
    isNonEmptyString(value.generatorVersion) && isNonEmptyString(value.seed)
  );
}
