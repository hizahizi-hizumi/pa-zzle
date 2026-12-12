import {
  type DifficultyAssessment,
  type DifficultyLevel,
  isInNumericRange,
  type NoAssessmentDetail,
  type NumericRange,
} from "@/games/difficulty";
import type {
  SolitaireDifficultyAnalysis,
  SolitaireNaturalTier,
  SolitaireTrapDepths,
} from "@/games/solitaire/problem/difficulty-analysis";

export type SolitaireDifficulty = DifficultyLevel;

const solitaireTrapBands = [1, 2, 3] as const;

export type SolitaireTrapBand = (typeof solitaireTrapBands)[number];

/**
 * 罠の後の進み G の段ごとの範囲。1: 組札が2枚以下進むと行き詰まり得る、2: 3〜6枚隠れる、3: 7枚以上隠れる。
 * 境目は L2〜L5 の件数がおおよそ揃う所に置いた。
 */
export const solitaireTrapBandRanges = {
  1: { minimum: 0, maximum: 2 },
  2: { minimum: 3, maximum: 6 },
  3: { minimum: 7, maximum: Number.POSITIVE_INFINITY },
} as const satisfies Record<SolitaireTrapBand, NumericRange>;

function getSolitaireTrapBand(depth: number): SolitaireTrapBand {
  const band = solitaireTrapBands.find((candidate) =>
    isInNumericRange(depth, solitaireTrapBandRanges[candidate]),
  );
  if (band === undefined) {
    throw new RangeError(`Solitaire trap depth is out of range: ${depth}`);
  }
  return band;
}

/**
 * レベルごとの基準表。段 T と、罠の後の進みの段 B の組。上のレベルはどちらも下げず、隣のレベルとは片方だけを1段上げる。
 * - 1: 置ける所に置いていけば、どう置いても解ける（段 T が1。B は問わない）。
 * - 2: 置いていくと詰む進め方があり、どの詰む手も、打った後に組札が2枚以下しか進まずに行き詰まることがある。
 * - 3: 置いていくと詰む進め方があり、その中に、打った後どう続けても組札が3枚以上進むまで行き詰まりが見えない手がある。
 * - 4: 置いていくだけでは、どの順でも詰む。どこかで「置けても置かない」判断が要る。
 * - 5: 置いていくだけではどの順でも詰み、打った後どう続けても組札が7枚以上進むまで行き詰まりが見えない詰む手がある。
 */
export const solitaireLevelCriteria = {
  "1": { tier: 1, trapBand: null },
  "2": { tier: 2, trapBand: 1 },
  "3": { tier: 2, trapBand: 2 },
  "4": { tier: 3, trapBand: 2 },
  "5": { tier: 3, trapBand: 3 },
} as const satisfies Record<
  SolitaireDifficulty,
  { tier: SolitaireNaturalTier; trapBand: SolitaireTrapBand | null }
>;

/**
 * 分類の結果。
 * - `invalid`: 解き筋が見つからない。
 * - `unsupported`: 素朴な解き方の網が大きすぎる（`natural-graph-too-large`）か、読むモデルの打ち切りで、罠があるか
 *   G の段が決まらない（`oracle-unresolved`）。
 * - `out-of-range`: 段1 か段3 だが素朴な手の変種で段が変わる（`natural-depends-on-move-types`）、罠が無い（`no-true-trap`）、
 *   1手の区切り方で G の段が変わる（`trap-depth-depends-on-grouping`）、安全な札をすぐ送る遊び方で G の段が変わるか
 *   その遊び方で罠が無い（`trap-depth-depends-on-play`）、どのレベルの組にも当たらない（`unlisted-combination`）。
 */
export type SolitaireDifficultyAssessment = DifficultyAssessment<{
  classified: NoAssessmentDetail;
  outOfRange: {
    reason:
      | "natural-depends-on-move-types"
      | "no-true-trap"
      | "trap-depth-depends-on-grouping"
      | "trap-depth-depends-on-play"
      | "unlisted-combination";
  };
  unsupported: { reason: "natural-graph-too-large" | "oracle-unresolved" };
  invalid: NoAssessmentDetail;
}>;

/**
 * G の段。どの区切り方・どの打ち切りの札付けでも、本当の G は［規則の1手の端の下限, 本当の選ぶ所の端の上限］に入るので、
 * その両端の段が同じときだけ段が決まる。規則の1手の端の上限の段が、本当の選ぶ所の端の下限の段より低ければ、区切り方で段が変わる。
 */
function findTrapBand(
  depths: SolitaireTrapDepths,
):
  | { status: "ok"; band: SolitaireTrapBand }
  | { status: "no-true-trap" | "grouping" | "unresolved" } {
  const { fine, choice } = depths;
  if (fine.possible === 0) {
    return { status: "no-true-trap" };
  }
  if (
    choice.low !== null &&
    fine.high !== null &&
    getSolitaireTrapBand(fine.high) < getSolitaireTrapBand(choice.low)
  ) {
    return { status: "grouping" };
  }
  if (
    fine.low === null ||
    choice.high === null ||
    getSolitaireTrapBand(fine.low) !== getSolitaireTrapBand(choice.high)
  ) {
    return { status: "unresolved" };
  }
  return { status: "ok", band: getSolitaireTrapBand(fine.low) };
}

export function assessSolitaireDifficulty(
  analysis: SolitaireDifficultyAnalysis,
): SolitaireDifficultyAssessment {
  if (analysis.status === "invalid") {
    return { status: "invalid" };
  }
  const { tiers, safeTier } = analysis.natural;
  const tierValues = Object.values(tiers);
  if (tierValues.some((tier) => tier === null)) {
    return { status: "unsupported", reason: "natural-graph-too-large" };
  }
  const tier = tiers.full!;
  if (tier !== 2 && tierValues.some((other) => other !== tier)) {
    return { status: "out-of-range", reason: "natural-depends-on-move-types" };
  }
  if (tier === 1) {
    return { status: "classified", difficulty: "1" };
  }
  const { traps } = analysis;
  if (traps === null) {
    throw new Error("Solitaire trap analysis is required for tiers 2 and 3");
  }
  const allBand = findTrapBand(traps.all);
  switch (allBand.status) {
    case "unresolved":
      return { status: "unsupported", reason: "oracle-unresolved" };
    case "no-true-trap":
      return { status: "out-of-range", reason: "no-true-trap" };
    case "grouping":
      return {
        status: "out-of-range",
        reason: "trap-depth-depends-on-grouping",
      };
    case "ok":
      break;
  }
  if (safeTier === tier) {
    const safeBand = traps.safe === null ? null : findTrapBand(traps.safe);
    if (safeBand?.status === "unresolved") {
      return { status: "unsupported", reason: "oracle-unresolved" };
    }
    if (safeBand?.status === "grouping") {
      return {
        status: "out-of-range",
        reason: "trap-depth-depends-on-grouping",
      };
    }
    if (safeBand?.status !== "ok" || safeBand.band !== allBand.band) {
      return { status: "out-of-range", reason: "trap-depth-depends-on-play" };
    }
  }
  const level = (
    Object.entries(solitaireLevelCriteria) as [
      SolitaireDifficulty,
      (typeof solitaireLevelCriteria)[SolitaireDifficulty],
    ][]
  ).find(
    ([, criteria]) =>
      criteria.tier === tier && criteria.trapBand === allBand.band,
  );
  return level === undefined
    ? { status: "out-of-range", reason: "unlisted-combination" }
    : { status: "classified", difficulty: level[0] };
}

export const _private = { getSolitaireTrapBand };
