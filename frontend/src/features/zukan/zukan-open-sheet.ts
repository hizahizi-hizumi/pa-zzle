import type {
  GameZukan,
  ZukanDifficultySection,
} from "@/features/zukan/zukan-collection";
import type { DifficultyLevel } from "@/games/difficulty";

export function findZukanOpenSection(
  zukan: Pick<GameZukan, "sections" | "latestPlayedDifficulty">,
  chosenDifficulty: DifficultyLevel | null = null,
): ZukanDifficultySection | null {
  const sections = zukan.sections.filter(({ problems }) => problems.length > 0);
  return (
    sections.find(({ difficulty }) => difficulty === chosenDifficulty) ??
    sections.find(
      ({ difficulty }) => difficulty === zukan.latestPlayedDifficulty,
    ) ??
    sections[0] ??
    null
  );
}
