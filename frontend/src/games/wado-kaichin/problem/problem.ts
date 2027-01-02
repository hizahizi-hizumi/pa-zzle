import { isRecordObject } from "@pa-zzle/shared/type-guards";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/recorded-problem-identity";
import {
  type WadoKaichinSurroundings,
  wadoKaichinPlaces,
} from "@/games/wado-kaichin/puzzle/rules";

/** 4つとも熟語になればどの字でも正解なので、答えは持たない。 */
export type WadoKaichinProblem = {
  surroundings: WadoKaichinSurroundings;
};

export const WADO_KAICHIN_GENERATOR_VERSION = "1";

/** `seed` は、まわりの漢字を左・上・右・下の順に並べた4字。 */
export type WadoKaichinProblemIdentity = {
  generatorVersion: typeof WADO_KAICHIN_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: Readonly<Record<string, never>>;
};

export type WadoKaichinRecordedProblemIdentity = RecordedProblemIdentity;

export type WadoKaichinIdentifiedProblem = {
  problem: WadoKaichinProblem;
  identity: WadoKaichinProblemIdentity;
};

const surroundingsPattern = /^\p{Script=Han}{4}$/u;

function isSurroundingsText(value: unknown): value is string {
  return (
    typeof value === "string" &&
    surroundingsPattern.test(value) &&
    new Set(value).size === wadoKaichinPlaces.length
  );
}

/** 左・上・右・下の順に並べた4字を読む。 */
export function parseWadoKaichinSurroundings(
  text: string,
): WadoKaichinSurroundings {
  if (!isSurroundingsText(text)) {
    throw new RangeError(`Invalid Wado Kaichin surroundings: ${text}`);
  }
  const [left = "", top = "", right = "", bottom = ""] = text;
  return { left, top, right, bottom };
}

export function formatWadoKaichinSurroundings(
  surroundings: WadoKaichinSurroundings,
): string {
  return wadoKaichinPlaces.map((place) => surroundings[place]).join("");
}

export function createWadoKaichinProblemIdentity({
  surroundings,
}: WadoKaichinProblem): WadoKaichinProblemIdentity {
  return {
    generatorVersion: WADO_KAICHIN_GENERATOR_VERSION,
    seed: formatWadoKaichinSurroundings(surroundings),
    conditions: {},
  };
}

export function isCurrentWadoKaichinProblemIdentity(
  value: unknown,
): value is WadoKaichinProblemIdentity {
  return (
    isRecordObject(value) &&
    value.generatorVersion === WADO_KAICHIN_GENERATOR_VERSION &&
    isSurroundingsText(value.seed) &&
    isRecordObject(value.conditions) &&
    Object.keys(value.conditions).length === 0
  );
}

export function isWadoKaichinRecordedProblemIdentity(
  value: unknown,
): value is WadoKaichinRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: WADO_KAICHIN_GENERATOR_VERSION,
    isProblemIdentity: isCurrentWadoKaichinProblemIdentity,
  });
}
