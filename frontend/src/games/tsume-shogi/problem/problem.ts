import { isInNumericRange } from "@/games/difficulty";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/problem-id";
import type { ProblemSeed } from "@/games/problem-seed";
import { isTsumeShogiMateWithin } from "@/games/tsume-shogi/puzzle/mate-search";
import {
  applyTsumeShogiMove,
  formatTsumeShogiMoveUsi,
  isTsumeShogiCheckmate,
  isTsumeShogiDefenderInCheck,
  isTsumeShogiLegalMove,
  parseTsumeShogiMoveUsi,
  type TsumeShogiMove,
} from "@/games/tsume-shogi/puzzle/moves";
import {
  formatTsumeShogiPosition,
  getTsumeShogiSideToMove,
  parseTsumeShogiPosition,
  type TsumeShogiPosition,
} from "@/games/tsume-shogi/puzzle/position";
import {
  isNonEmptyString,
  isNonNegativeInteger,
  isPositiveInteger,
  isRecordObject,
} from "@/lib/type-guards";

export type TsumeShogiProblem = {
  initialPosition: TsumeShogiPosition;
  plies: number;
  mainLine: readonly TsumeShogiMove[];
};

export type TsumeShogiProblemText = {
  sfen: string;
  mainLine: readonly string[];
};

/** 生成器が扱う手数。1手詰は通常の難易度の手数としては扱わないが、逆算の起点として作る。 */
export const tsumeShogiGenerationPlies = [1, 3, 5] as const;

export type TsumeShogiGenerationPlies =
  (typeof tsumeShogiGenerationPlies)[number];

/** 生成手順を変えて同じ identity から別の問題ができるようになったら上げる。 */
export const TSUME_SHOGI_GENERATOR_VERSION = "1";

export type TsumeShogiRootCheckRange = {
  minimum: number;
  maximum: number;
};

export const tsumeShogiBaseMates = ["board-move"] as const;

export type TsumeShogiBaseMate = (typeof tsumeShogiBaseMates)[number];

const baseMateSeedLabels = {
  "board-move": "move",
} as const satisfies Record<TsumeShogiBaseMate, string>;

export const tsumeShogiBaseKingAreas = ["middle"] as const;

export type TsumeShogiBaseKingArea = (typeof tsumeShogiBaseKingAreas)[number];

const baseKingAreaSeedLabels = {
  middle: "mid",
} as const satisfies Record<TsumeShogiBaseKingArea, string>;

export type TsumeShogiGenerationConditions = {
  plies: TsumeShogiGenerationPlies;
  rootChecks?: TsumeShogiRootCheckRange;
  baseMate?: TsumeShogiBaseMate;
  baseKingArea?: TsumeShogiBaseKingArea;
};

export type TsumeShogiProblemIdentity = {
  generatorVersion: typeof TSUME_SHOGI_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: TsumeShogiGenerationConditions;
};

export type TsumeShogiRecordedProblemIdentity = RecordedProblemIdentity;

export type TsumeShogiIdentifiedProblem = {
  problem: TsumeShogiProblem;
  identity: TsumeShogiProblemIdentity;
};

export type TsumeShogiSolveWorkload = {
  plies: number;
  rootChecks: number;
  plausibleWrong: number;
  deepDecoyCount: number;
};

export function createTsumeShogiProblemIdentity(
  plies: TsumeShogiGenerationPlies,
  candidateIndex: number,
  rootChecks?: TsumeShogiRootCheckRange,
  baseMate?: TsumeShogiBaseMate,
  baseKingArea?: TsumeShogiBaseKingArea,
): TsumeShogiProblemIdentity {
  const seedParts = [
    "ts",
    plies,
    ...(rootChecks === undefined
      ? []
      : [`c${rootChecks.minimum}`, rootChecks.maximum]),
    ...(baseMate === undefined ? [] : [baseMateSeedLabels[baseMate]]),
    ...(baseKingArea === undefined
      ? []
      : [baseKingAreaSeedLabels[baseKingArea]]),
    candidateIndex,
  ];
  return {
    generatorVersion: TSUME_SHOGI_GENERATOR_VERSION,
    seed: seedParts.join("-"),
    conditions: copyTsumeShogiGenerationConditions({
      plies,
      rootChecks,
      baseMate,
      baseKingArea,
    }),
  };
}

export function copyTsumeShogiGenerationConditions({
  plies,
  rootChecks,
  baseMate,
  baseKingArea,
}: TsumeShogiGenerationConditions): TsumeShogiGenerationConditions {
  return {
    plies,
    ...(rootChecks === undefined ? {} : { rootChecks: { ...rootChecks } }),
    ...(baseMate === undefined ? {} : { baseMate }),
    ...(baseKingArea === undefined ? {} : { baseKingArea }),
  };
}

export function formatTsumeShogiGenerationConditionsText({
  plies,
  rootChecks,
  baseMate,
  baseKingArea,
}: TsumeShogiGenerationConditions): string {
  return [
    String(plies),
    ...(rootChecks === undefined
      ? []
      : [`${rootChecks.minimum}-${rootChecks.maximum}`]),
    ...(baseMate === undefined ? [] : [baseMate]),
    ...(baseKingArea === undefined ? [] : [baseKingArea]),
  ].join(":");
}

export function parseTsumeShogiGenerationConditionsText(
  text: string,
): TsumeShogiGenerationConditions {
  const match = text
    .trim()
    .match(/^(\d+)(?::(\d+)-(\d+))?(?::([a-z-]+))?(?::([a-z-]+))?$/);
  const plies = Number(match?.[1]);
  const [baseMate, baseKingArea] =
    match?.[5] === undefined && isTsumeShogiBaseKingArea(match?.[4])
      ? [undefined, match[4]]
      : [match?.[4], match?.[5]];
  if (
    !match ||
    !isTsumeShogiGenerationPlies(plies) ||
    (baseMate !== undefined && !isTsumeShogiBaseMate(baseMate)) ||
    (baseKingArea !== undefined && !isTsumeShogiBaseKingArea(baseKingArea))
  ) {
    throw new RangeError(`Invalid Tsume Shogi generation conditions: ${text}`);
  }
  return copyTsumeShogiGenerationConditions({
    plies,
    rootChecks:
      match[2] === undefined
        ? undefined
        : { minimum: Number(match[2]), maximum: Number(match[3]) },
    baseMate,
    baseKingArea,
  });
}

export function isSameTsumeShogiGenerationConditions(
  left: TsumeShogiGenerationConditions,
  right: TsumeShogiGenerationConditions,
): boolean {
  return (
    left.plies === right.plies &&
    left.rootChecks?.minimum === right.rootChecks?.minimum &&
    left.rootChecks?.maximum === right.rootChecks?.maximum &&
    left.baseMate === right.baseMate &&
    left.baseKingArea === right.baseKingArea
  );
}

export function parseTsumeShogiBaseMateSeedLabel(
  label: string,
): TsumeShogiBaseMate | undefined {
  return tsumeShogiBaseMates.find(
    (baseMate) => baseMateSeedLabels[baseMate] === label,
  );
}

export function parseTsumeShogiBaseKingAreaSeedLabel(
  label: string,
): TsumeShogiBaseKingArea | undefined {
  return tsumeShogiBaseKingAreas.find(
    (area) => baseKingAreaSeedLabels[area] === label,
  );
}

export function isTsumeShogiBaseKingArea(
  value: unknown,
): value is TsumeShogiBaseKingArea {
  return tsumeShogiBaseKingAreas.some((area) => area === value);
}

export function isTsumeShogiBaseMate(
  value: unknown,
): value is TsumeShogiBaseMate {
  return tsumeShogiBaseMates.some((baseMate) => baseMate === value);
}

export function isTsumeShogiGenerationPlies(
  value: unknown,
): value is TsumeShogiGenerationPlies {
  return tsumeShogiGenerationPlies.some((plies) => plies === value);
}

export function isCurrentTsumeShogiProblemIdentity(
  value: unknown,
): value is TsumeShogiProblemIdentity {
  return (
    isRecordObject(value) &&
    isRecordObject(value.conditions) &&
    value.generatorVersion === TSUME_SHOGI_GENERATOR_VERSION &&
    isNonEmptyString(value.seed) &&
    isTsumeShogiGenerationPlies(value.conditions.plies) &&
    (value.conditions.rootChecks === undefined ||
      isTsumeShogiRootCheckRange(value.conditions.rootChecks)) &&
    (value.conditions.baseMate === undefined ||
      isTsumeShogiBaseMate(value.conditions.baseMate)) &&
    (value.conditions.baseKingArea === undefined ||
      isTsumeShogiBaseKingArea(value.conditions.baseKingArea))
  );
}

export function isTsumeShogiRecordedProblemIdentity(
  value: unknown,
): value is TsumeShogiRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: TSUME_SHOGI_GENERATOR_VERSION,
    isProblemIdentity: isCurrentTsumeShogiProblemIdentity,
  });
}

/**
 * 記録から読み戻した値が、作業の量として読めるかを確かめる。
 * 手数は正の奇数で、初手の王手は作意の初手があるので1以上。深い紛れはもっともらしい誤王手に含まれ、
 * もっともらしい誤王手は誤王手なので、どの判断地点でも王手の数より少ない（初手以外の判断地点の王手の数は持たないので、
 * 和どうしの大小までは確かめない）。生成器の版が今と違う記録も読めるよう、手数は今の生成器の範囲に限らない。
 */
export function isTsumeShogiSolveWorkload(
  value: unknown,
): value is TsumeShogiSolveWorkload {
  if (!isRecordObject(value)) {
    return false;
  }

  const { plies, rootChecks, plausibleWrong, deepDecoyCount } = value;
  return (
    isNonNegativeInteger(plies) &&
    plies % 2 === 1 &&
    isPositiveInteger(rootChecks) &&
    isNonNegativeInteger(plausibleWrong) &&
    isNonNegativeInteger(deepDecoyCount) &&
    deepDecoyCount <= plausibleWrong
  );
}

export function isTsumeShogiWorkloadOfIdentity(
  workload: TsumeShogiSolveWorkload,
  identity: TsumeShogiProblemIdentity,
): boolean {
  const { plies, rootChecks } = identity.conditions;
  return (
    workload.plies === plies &&
    (rootChecks === undefined ||
      isInNumericRange(workload.rootChecks, rootChecks))
  );
}

export function isTsumeShogiRootCheckRange(
  value: unknown,
): value is TsumeShogiRootCheckRange {
  return (
    isRecordObject(value) &&
    isPositiveInteger(value.minimum) &&
    isPositiveInteger(value.maximum) &&
    value.minimum <= value.maximum
  );
}

/**
 * 問題として遊べるかを確かめる。
 * 攻方の正解が一意かなどの品質は生成時の strict validator が確かめる。
 */
export function assertTsumeShogiProblem(problem: TsumeShogiProblem): void {
  const { initialPosition, plies, mainLine } = problem;
  if (!Number.isInteger(plies) || plies < 1 || plies % 2 === 0) {
    throw new RangeError(`手数は正の奇数にしてください: ${plies}`);
  }
  if (getTsumeShogiSideToMove(initialPosition) !== "attacker") {
    throw new RangeError("初期局面は攻方の手番にしてください");
  }
  if (mainLine.length !== plies) {
    throw new RangeError(
      `作意の長さが手数と違います: ${mainLine.length} / ${plies}`,
    );
  }
  let position = initialPosition;
  for (const [index, move] of mainLine.entries()) {
    if (!isTsumeShogiLegalMove(position, move)) {
      throw new RangeError(
        `作意の ${index + 1} 手目が合法手ではありません: ${formatTsumeShogiMoveUsi(move)}`,
      );
    }
    position = applyTsumeShogiMove(position, move);
    const isAttackerMove = index % 2 === 0;
    if (isAttackerMove && !isTsumeShogiDefenderInCheck(position)) {
      throw new RangeError(`作意の ${index + 1} 手目が王手ではありません`);
    }
    if (
      isAttackerMove &&
      !isTsumeShogiMateWithin(position, plies - index - 1)
    ) {
      throw new RangeError(
        `作意の ${index + 1} 手目の後、残りの手数以内に詰みません`,
      );
    }
  }
  if (!isTsumeShogiCheckmate(position)) {
    throw new RangeError("作意の最後で詰んでいません");
  }
}

export function formatTsumeShogiProblemText(
  problem: TsumeShogiProblem,
): TsumeShogiProblemText {
  return {
    sfen: formatTsumeShogiPosition(problem.initialPosition),
    mainLine: problem.mainLine.map(formatTsumeShogiMoveUsi),
  };
}

export function parseTsumeShogiProblemText(
  text: TsumeShogiProblemText,
): TsumeShogiProblem {
  return {
    initialPosition: parseTsumeShogiPosition(text.sfen),
    plies: text.mainLine.length,
    mainLine: text.mainLine.map(parseTsumeShogiMoveUsi),
  };
}
