import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import {
  type GameZukan,
  getZukanProblemStatus,
  type ZukanDifficultySection,
  type ZukanGameSource,
  type ZukanProblem,
  type ZukanProblemStatus,
} from "@/features/zukan/zukan-collection";
import {
  findZukanChanges,
  type ZukanViewedStatuses,
} from "@/features/zukan/zukan-last-viewed";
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

export type ZukanOpenSheet = {
  difficulty: DifficultyLevel;
  statuses: readonly ZukanProblemStatus[];
  latestSolvedIndex: number | null;
};

function findLatestRecord(
  gameId: string,
  records: readonly PlayRecord[],
): PlayRecord | null {
  let latest: PlayRecord | null = null;
  for (const record of records) {
    if (
      record.gameId === gameId &&
      (latest === null || record.completedAt > latest.completedAt)
    ) {
      latest = record;
    }
  }
  return latest;
}

type ZukanRecordSource = Pick<
  ZukanGameSource,
  "id" | "recordProblemPlayTarget"
>;

function findLatestSolvedIndex(
  game: ZukanRecordSource,
  records: readonly PlayRecord[],
  section: ZukanDifficultySection,
): number | null {
  const latest = findLatestRecord(game.id, records);
  const target = latest === null ? null : game.recordProblemPlayTarget(latest);
  if (target === null || target.difficulty !== section.difficulty) {
    return null;
  }
  const index = section.problems.findIndex(
    ({ problemId }) => problemId === target.problemId,
  );
  return index === -1 ? null : index;
}

/** `zukan` は同じ `game` と `records` から導いた図鑑を渡す。 */
export function findZukanOpenSheet(
  game: ZukanRecordSource,
  zukan: GameZukan,
  records: readonly PlayRecord[],
  lastViewed: ZukanViewedStatuses | null,
): ZukanOpenSheet | null {
  const section = findZukanOpenSection(zukan);
  if (section === null) {
    return null;
  }
  const changes = findZukanChanges(zukan, lastViewed).byDifficulty[
    section.difficulty
  ];
  return {
    difficulty: section.difficulty,
    statuses: section.problems.map(
      (problem) =>
        changes?.get(problem.problemId)?.previousStatus ??
        getZukanProblemStatus(problem),
    ),
    latestSolvedIndex: findLatestSolvedIndex(game, records, section),
  };
}

function findSheetProblem(
  zukan: GameZukan,
  difficulty: string,
  index: number,
): { section: ZukanDifficultySection; problem: ZukanProblem } | null {
  const section = zukan.sections.find(
    (candidate) => candidate.difficulty === difficulty,
  );
  const problem = section?.problems[index];
  return section === undefined || problem === undefined
    ? null
    : { section, problem };
}

export function hasZukanProblemChanged(
  zukan: GameZukan,
  lastViewed: ZukanViewedStatuses | null,
  difficulty: string,
  index: number,
): boolean {
  const found = findSheetProblem(zukan, difficulty, index);
  if (found === null) {
    return false;
  }
  const changes = findZukanChanges(zukan, lastViewed).byDifficulty;
  return (
    changes[found.section.difficulty]?.has(found.problem.problemId) === true
  );
}

export function markZukanProblemViewed(
  zukan: GameZukan,
  lastViewed: ZukanViewedStatuses | null,
  difficulty: string,
  index: number,
): ZukanViewedStatuses | null {
  const found = findSheetProblem(zukan, difficulty, index);
  if (lastViewed === null || found === null) {
    return null;
  }
  const { section, problem } = found;
  const viewedSection = lastViewed[section.difficulty];
  // 前回の状態がないまま1問だけを保存すると、ほかの解いた問題がすべて変化として扱われるため、書かせない。
  if (viewedSection === undefined) {
    return null;
  }
  const status = getZukanProblemStatus(problem);
  if (status === "untouched") {
    return null;
  }
  return {
    [section.difficulty]: {
      ...viewedSection,
      [problem.problemId]: status,
    },
  };
}
