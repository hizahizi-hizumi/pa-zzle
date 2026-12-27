import type { SkyscrapersCandidate } from "@/games/skyscrapers/problem/generation/candidate";
import {
  getCityKey,
  measureClueDifference,
} from "@/games/skyscrapers/problem/generation/symmetry";

/** 外の数字の違いがここまでの問題は、始めの見た目がほぼ同じなので問題集に両方は入れない。 */
export const SKYSCRAPERS_NEAR_DIFFERENCE_LIMIT = 2;

/** 4×4 の街は回転・裏返しを除くと少ないので、同じ街を2問まで使う。 */
const SMALLEST_BOARD_CITY_USE_LIMIT = 2;
const CITY_USE_LIMIT = 1;

export function getSkyscrapersCityUseLimit(size: number): number {
  return size === 4 ? SMALLEST_BOARD_CITY_USE_LIMIT : CITY_USE_LIMIT;
}

export type SkyscrapersPoolDecision = "accept" | "same-city" | "near";

/** `accepted` は、ほかのレベルを含む、先に採った問題の全部。 */
export function judgeSkyscrapersPoolCandidate(
  candidate: SkyscrapersCandidate,
  accepted: readonly SkyscrapersCandidate[],
): SkyscrapersPoolDecision {
  const sameSize = accepted.filter(
    ({ city }) => city.length === candidate.city.length,
  );
  const cityKey = getCityKey(candidate.city);
  const sameCityCount = sameSize.filter(
    ({ city }) => getCityKey(city) === cityKey,
  ).length;
  if (
    sameCityCount >=
    getSkyscrapersCityUseLimit(Math.sqrt(candidate.city.length))
  ) {
    return "same-city";
  }
  return sameSize.some(
    ({ clues }) =>
      measureClueDifference(candidate.clues, clues) <=
      SKYSCRAPERS_NEAR_DIFFERENCE_LIMIT,
  )
    ? "near"
    : "accept";
}
