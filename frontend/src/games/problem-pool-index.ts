import {
  createProblemId,
  type ProblemId,
  type ProblemIdentity,
} from "@pa-zzle/shared/problem-id";

export type ProblemPoolPosition<Entry> = {
  entry: Entry;
  entryIndex: number;
};

export type ProblemPoolIndex<Difficulty extends string, Entry> = {
  findPositionById: (
    difficulty: Difficulty,
    problemId: string,
  ) => ProblemPoolPosition<Entry> | null;
  listProblemIds: (difficulty: Difficulty) => readonly ProblemId[];
};

export function createProblemPoolIndex<Difficulty extends string, Entry>(
  levels: Readonly<Record<Difficulty, readonly Entry[]>>,
  toIdentity: (entry: Entry, difficulty: Difficulty) => ProblemIdentity,
): ProblemPoolIndex<Difficulty, Entry> {
  type IndexedPosition = ProblemPoolPosition<Entry> & {
    difficulty: Difficulty;
  };
  type Index = {
    positionsById: ReadonlyMap<ProblemId, IndexedPosition>;
    idsByDifficulty: Readonly<Record<Difficulty, readonly ProblemId[]>>;
  };
  let index: Index | undefined;

  function getIndex(): Index {
    if (index) {
      return index;
    }
    const positionsById = new Map<ProblemId, IndexedPosition>();
    const idsByDifficulty = {} as Record<Difficulty, ProblemId[]>;
    for (const difficulty of Object.keys(levels) as Difficulty[]) {
      idsByDifficulty[difficulty] = levels[difficulty].map(
        (entry, entryIndex) => {
          const problemId = createProblemId(toIdentity(entry, difficulty));
          positionsById.set(problemId, { difficulty, entry, entryIndex });
          return problemId;
        },
      );
    }
    index = { positionsById, idsByDifficulty };
    return index;
  }

  return {
    findPositionById(difficulty, problemId) {
      const position = getIndex().positionsById.get(problemId);
      return position?.difficulty === difficulty
        ? { entry: position.entry, entryIndex: position.entryIndex }
        : null;
    },
    listProblemIds(difficulty) {
      return getIndex().idsByDifficulty[difficulty];
    },
  };
}
