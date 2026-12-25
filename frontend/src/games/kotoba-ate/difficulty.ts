import { type DifficultyLevel, difficultyLevels } from "@/games/difficulty";
import type { KotobaAteProblem } from "@/games/kotoba-ate/problem/problem";
import type { KotobaAteWordLength } from "@/games/kotoba-ate/puzzle/word";

export type KotobaAteDifficulty = DifficultyLevel;

export type KotobaAteOpenedPlace = "head" | "middle";

export type KotobaAteLevelCriteria = {
  wordLength: KotobaAteWordLength;
  openedPlace: KotobaAteOpenedPlace;
};

export const kotobaAteLevelCriteria = {
  "1": { wordLength: 4, openedPlace: "head" },
  "2": { wordLength: 4, openedPlace: "middle" },
  "3": { wordLength: 5, openedPlace: "middle" },
  "4": { wordLength: 6, openedPlace: "middle" },
  "5": { wordLength: 7, openedPlace: "middle" },
} as const satisfies Record<KotobaAteDifficulty, KotobaAteLevelCriteria>;

export function isInKotobaAteOpenedPlace(
  { answer, openedIndex }: KotobaAteProblem,
  openedPlace: KotobaAteOpenedPlace,
): boolean {
  return openedPlace === "head"
    ? openedIndex === 0
    : openedIndex > 0 && openedIndex < answer.length - 1;
}

export function findKotobaAteLevel(
  problem: KotobaAteProblem,
): KotobaAteDifficulty | null {
  return (
    difficultyLevels.find(({ id }) => {
      const { wordLength, openedPlace } = kotobaAteLevelCriteria[id];
      return (
        problem.answer.length === wordLength &&
        isInKotobaAteOpenedPlace(problem, openedPlace)
      );
    })?.id ?? null
  );
}
