import {
  classifyNumberPyramidReading,
  type NumberPyramidDifficulty,
  needsNumberPyramidLevelReadings,
} from "@/games/number-pyramid/difficulty";
import {
  analyzeNumberPyramidReading,
  countNumberPyramidReadings,
  numberPyramidReadingLimits,
} from "@/games/number-pyramid/problem/difficulty-analysis";
import {
  hasUniqueNumberPyramidAnswer,
  stackNumberPyramidBase,
} from "@/games/number-pyramid/problem/generation/answer-index";
import {
  type NumberPyramidReadingScope,
  readNumberPyramid,
} from "@/games/number-pyramid/problem/generation/read-model";
import {
  NUMBER_PYRAMID_GENERATOR_VERSION,
  type NumberPyramidBaseSize,
} from "@/games/number-pyramid/problem/problem";
import {
  getNumberPyramidCellPosition,
  NUMBER_PYRAMID_BASE_VALUES,
  type NumberPyramidBoard,
} from "@/games/number-pyramid/puzzle/board";
import {
  createProblemSeededRandom,
  type ProblemRandom,
  pickProblemValue,
  shuffleProblemValues,
} from "@/games/problem-seed";

/** レベルと大きさごとの流れの中の、候補の番号。 */
export type NumberPyramidCandidateKey = {
  difficulty: NumberPyramidDifficulty;
  baseSize: NumberPyramidBaseSize;
  index: number;
};

export type NumberPyramidCandidate = {
  /** 下の段の答え。 */
  baseValues: readonly number[];
  clueCellIndices: readonly number[];
};

/** 計算を止めるための上限で、人の難しさとは関わらない。 */
const SEARCH_STEP_LIMIT = 300;

type Answer = { baseSize: number; cells: readonly number[] };

export function showNumberPyramidClues(
  { baseSize, cells }: Answer,
  clueCellIndices: ReadonlySet<number>,
): NumberPyramidBoard {
  return {
    baseSize,
    cells: cells.map((value, cellIndex) =>
      clueCellIndices.has(cellIndex) ? value : null,
    ),
  };
}

/** 答えが1つの間だけ、数を隠す。半分は下の段から隠し、上の段を多めに残す。 */
function createReducedProblem(
  baseSize: number,
  random: ProblemRandom,
): { answer: Answer; clueCellIndices: Set<number> } {
  const cells = stackNumberPyramidBase(
    shuffleProblemValues(NUMBER_PYRAMID_BASE_VALUES, random).slice(0, baseSize),
  );
  const shuffled = shuffleProblemValues([...cells.keys()], random);
  const order =
    random() < 0.5
      ? shuffled
      : shuffled
          .map((cellIndex) => ({
            cellIndex,
            row: getNumberPyramidCellPosition(baseSize, cellIndex).row,
          }))
          .sort((left, right) => left.row - right.row)
          .map(({ cellIndex }) => cellIndex);
  const clueCellIndices = new Set(order);
  for (const cellIndex of order) {
    clueCellIndices.delete(cellIndex);
    if (!hasUniqueNumberPyramidAnswer(baseSize, cells, clueCellIndices)) {
      clueCellIndices.add(cellIndex);
    }
  }
  return { answer: { baseSize, cells }, clueCellIndices };
}

function toggle(values: Set<number>, value: number): void {
  if (!values.delete(value)) {
    values.add(value);
  }
}

/** 見せるマスを1つ増減するか、1つ入れ替えるか、2つ増減する。 */
function changeClues(
  clueCellIndices: ReadonlySet<number>,
  cellCount: number,
  random: ProblemRandom,
): Set<number> {
  const changed = new Set(clueCellIndices);
  function toggleAnyCell(): void {
    toggle(changed, Math.floor(random() * cellCount));
  }
  const choice = random();
  if (choice < 0.3) {
    toggleAnyCell();
  } else if (choice < 0.8 && changed.size < cellCount) {
    const hidden = Array.from(
      { length: cellCount },
      (_, index) => index,
    ).filter((cellIndex) => !changed.has(cellIndex));
    changed.delete(pickProblemValue([...changed], random));
    changed.add(pickProblemValue(hidden, random));
  } else {
    toggleAnyCell();
    toggleAnyCell();
  }
  return changed;
}

type LevelAim = {
  /** これより多い読みは、狙いから外れたとみなす。 */
  targetReadingCount: number;
  minimumReadingCount: number;
  /** 足し引き1つごとに引く点。 */
  sumCost: number;
};

const levelAims = {
  "1": { targetReadingCount: 1, minimumReadingCount: 1, sumCost: 0.1 },
  "2": { targetReadingCount: 2, minimumReadingCount: 2, sumCost: 0.3 },
  "3": { targetReadingCount: 2, minimumReadingCount: 2, sumCost: 0.3 },
  "4": { targetReadingCount: 9, minimumReadingCount: 3, sumCost: 0.3 },
  "5": { targetReadingCount: 9, minimumReadingCount: 3, sumCost: 0.3 },
} as const satisfies Record<NumberPyramidDifficulty, LevelAim>;

function needsAimedScope(
  clues: NumberPyramidBoard,
  difficulty: NumberPyramidDifficulty,
): boolean {
  function isSolvedWithin(scope: NumberPyramidReadingScope): boolean {
    return readNumberPyramid(clues, scope, numberPyramidReadingLimits).solved;
  }
  if (difficulty === "1" || difficulty === "2") {
    return isSolvedWithin("three-rows");
  }
  return (
    !isSolvedWithin("three-rows") &&
    isSolvedWithin("all-rows") === (difficulty !== "5")
  );
}

type Evaluation = {
  score: number;
  /** 読みの範囲と回数が狙いに届いた。全部の条件を通るかは、別に確かめる。 */
  reachesAim: boolean;
};

/** 狙うレベルへの近さ。読みの回数は、候補を忘れる読み方で数え、ほかの読み方でレベルの回数を下回るなら、1回足りないとみなす。 */
function evaluate(
  clues: NumberPyramidBoard,
  difficulty: NumberPyramidDifficulty,
): Evaluation {
  const reading = readNumberPyramid(clues, "two-numbers", {
    ...numberPyramidReadingLimits,
    remembersCandidates: false,
  });
  if (!reading.solved) {
    return { score: -99, reachesAim: false };
  }
  const { targetReadingCount, minimumReadingCount, sumCost } =
    levelAims[difficulty];
  const needsScope = needsAimedScope(clues, difficulty);
  const countedReadings = countNumberPyramidReadings(reading);
  const reachesAim =
    needsScope &&
    countedReadings >= minimumReadingCount &&
    // 探す途中では、時間のかかる、行ごとの引き算までは見ない。最後の分類で確かめる。
    needsNumberPyramidLevelReadings(clues, difficulty, { worksOnRows: false });
  const readingCount = reachesAim
    ? countedReadings
    : Math.min(countedReadings, minimumReadingCount - 1);
  const sumCount = reading.sumRuns.reduce((sum, count) => sum + count, 0);
  const emptyValues = reading.cells.filter(
    (_, cellIndex) => clues.cells[cellIndex] === null,
  );
  const threeDigitCellCount = emptyValues.filter(
    (value) => value !== null && value >= 100,
  ).length;
  return {
    score:
      3 * Math.min(readingCount, targetReadingCount) -
      3 * Math.max(0, readingCount - targetReadingCount) -
      sumCost * (sumCount + (reading.sumRuns.at(-1) ?? 0)) +
      (needsScope ? 4 : 0) -
      (emptyValues.length <= clues.baseSize ? 5 : 0) -
      2 * Math.max(0, threeDigitCellCount - 1),
    reachesAim,
  };
}

/** 少し悪い並びへも、悪くなる幅 x に対して e^(-x / 0.8) の割合で動く。 */
function acceptsChange(
  scoreDifference: number,
  random: ProblemRandom,
): boolean {
  return scoreDifference >= 0 || random() < Math.exp(scoreDifference / 0.8);
}

/** 読みだけで解ける問題に当たるまで作り直す。 */
function createReadableProblem(
  baseSize: number,
  random: ProblemRandom,
): ReturnType<typeof createReducedProblem> {
  for (;;) {
    const problem = createReducedProblem(baseSize, random);
    const clues = showNumberPyramidClues(
      problem.answer,
      problem.clueCellIndices,
    );
    if (analyzeNumberPyramidReading(clues).status === "analyzed") {
      return problem;
    }
  }
}

/**
 * 見せるマスを入れ替えながら狙うレベルへ近づけ、分類を通ったらそこで止める。通らないまま打ち切ったら `null`。
 * 同じ番号からは、いつも同じ候補ができる。
 */
export function generateNumberPyramidCandidate({
  difficulty,
  baseSize,
  index,
}: NumberPyramidCandidateKey): NumberPyramidCandidate | null {
  const random = createProblemSeededRandom(
    `number-pyramid-${NUMBER_PYRAMID_GENERATOR_VERSION}-${difficulty}-${baseSize}-${index}`,
  );
  const { answer, ...reduced } = createReadableProblem(baseSize, random);
  let { clueCellIndices } = reduced;
  let current = evaluate(
    showNumberPyramidClues(answer, clueCellIndices),
    difficulty,
  );
  for (let step = 0; step <= SEARCH_STEP_LIMIT; step += 1) {
    if (current.reachesAim) {
      const assessment = classifyNumberPyramidReading(
        showNumberPyramidClues(answer, clueCellIndices),
      );
      if (
        assessment.status === "classified" &&
        assessment.difficulty === difficulty
      ) {
        return {
          baseValues: answer.cells.slice(0, baseSize),
          clueCellIndices: [...clueCellIndices].sort(
            (left, right) => left - right,
          ),
        };
      }
      current = { ...current, reachesAim: false };
    }
    const changed = changeClues(clueCellIndices, answer.cells.length, random);
    if (
      changed.size === 0 ||
      !hasUniqueNumberPyramidAnswer(baseSize, answer.cells, changed)
    ) {
      continue;
    }
    const next = evaluate(showNumberPyramidClues(answer, changed), difficulty);
    if (acceptsChange(next.score - current.score, random)) {
      current = next;
      clueCellIndices = changed;
    }
  }
  return null;
}
