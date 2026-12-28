import { difficultyLevels } from "@/games/difficulty";
import type { LightsOffDifficulty } from "@/games/lights-off/difficulty";
import { listMostCrossLikeCells } from "@/games/lights-off/problem/generation/glance-solver";
import {
  type LightsOffReadingStep,
  readLightsOffProblem,
} from "@/games/lights-off/problem/generation/human-solver";
import { getLightsOffReadingBoard } from "@/games/lights-off/problem/generation/reading-board";
import {
  type LightsOffPooledProblem,
  listLightsOffPoolEntries,
  toLightsOffPooledProblem,
} from "@/games/lights-off/problem/problem-pool";
import type { LightsOffCellFlags } from "@/games/lights-off/puzzle/board";
import { areAllLightsOff } from "@/games/lights-off/puzzle/rules";
import { pressLightsOffCell } from "@/games/lights-off/puzzle/transitions";
import {
  calculateLightsOffPlayScore,
  countLightsOffExtraMoves,
  LIGHTS_OFF_SPEED_INITIAL_RECOGNITION_MS,
  LIGHTS_OFF_SPEED_PER_CHECKED_CELL_MS,
  LIGHTS_OFF_SPEED_PER_MINIMUM_PRESS_MS,
} from "@/games/lights-off/score";
import {
  createLightsOffSession,
  getLightsOffSessionResult,
  type LightsOffSession,
  pressLightsOffSessionCell,
  restartLightsOffSession,
} from "@/games/lights-off/session/session";
import {
  createProblemSeededRandom,
  pickProblemValue,
} from "@/games/problem-seed";
import { readToolOptions } from "../toolkit/options";
import {
  correlateRanks,
  interpolatedQuantile,
  sortAscending,
} from "../toolkit/statistics";

const defaultFormulas = "10,10,0;10,2,4;10,2,5;10,2,6;10,3,4";

const usage = `Usage: bun run --cwd problem-pools analyze lights-off-score [options]

同梱の問題集で、解き方の違う人の点を製品の採点で求めて並べ、基準時間の式の候補を比べる。
かかる時間は人のプレイではなく、読みの道筋から見積もった値（このファイルの referenceSeconds）。係数を決め直すときと、問題集を作り直した
ときに流す。

Options:
  --formulas <f;...>   比べる基準時間の式。1つは「盤面把握,最短の1手,確かめる1マス」の秒数 (default: ${defaultFormulas})`;

const options = readToolOptions(usage, { values: ["formulas"] });

/** 人の時間の見積もり。実際のプレイを測った値ではない。 */
const referenceSeconds = {
  graspBoard: 5,
  /** 段ごとに、手を付ける所を探す時間。 */
  findSpot: 2,
  /** 1つのマスとその周りを見て、押すかを決める時間。 */
  checkSeenCell: 2,
  /** 仮に決めて先を追うときの1マス。途中の形を覚えておくのと、外れの仮定を捨てるのに時間がかかる。 */
  checkAssumedCell: 5,
  press: 1,
  /** 間違いに気づいて、読み直す時間。 */
  reconsider: 15,
  peek: 2,
  /** 手順のとおりに押すときと、覚えた答えをなぞるときの1回。 */
  mechanicalPress: 0.8,
  /** 見た目だけで押すときの1回。 */
  guessPress: 1.5,
} as const;

/** 見た目だけで押す人があきらめるまでの、押す回数。最短の手数のこの倍まで。 */
const guessPressLimitRatio = 10;

type Problem = {
  difficulty: LightsOffDifficulty;
  pooled: LightsOffPooledProblem;
  presses: readonly number[];
  readingSeconds: number;
};

/** 盤の操作。`"restart"` は盤面を戻す。 */
type Action = number | "restart";

/** 解き方ごとの、操作の並びとかかる時間。解けなければ `null`。 */
type Player = {
  name: string;
  play: (
    problem: Problem,
  ) => { actions: readonly Action[]; seconds: number } | null;
};

function estimateReadingSeconds(
  steps: readonly LightsOffReadingStep[],
): number {
  return steps.reduce<number>(
    (seconds, { depth, checkedCellCount, pressedCells }) =>
      seconds +
      referenceSeconds.findSpot +
      checkedCellCount *
        (depth === 0
          ? referenceSeconds.checkSeenCell
          : referenceSeconds.checkAssumedCell) +
      pressedCells.length * referenceSeconds.press,
    referenceSeconds.graspBoard,
  );
}

function readProblem(
  difficulty: LightsOffDifficulty,
  pooled: LightsOffPooledProblem,
): Problem {
  const { board, initialLights } = pooled.problem;
  const { steps } = readLightsOffProblem(
    getLightsOffReadingBoard(board.size),
    initialLights,
  );
  return {
    difficulty,
    pooled,
    presses: steps.flatMap(({ pressedCells }) => pressedCells),
    readingSeconds: estimateReadingSeconds(steps),
  };
}

/** 読んだとおりに押すが、`count` 回だけ、違うマスを押して次へ進み、後から押し直す。 */
function reconsider({ pooled, presses }: Problem, count: number): Action[] {
  const wrongCells = pooled.problem.initialLights
    .flatMap((_, cellIndex) => (presses.includes(cellIndex) ? [] : [cellIndex]))
    .slice(0, count);
  return presses.flatMap((cellIndex, index) => {
    const wrongCell = wrongCells[index];
    return wrongCell === undefined
      ? [cellIndex]
      : [wrongCell, cellIndex, wrongCell];
  });
}

/** 点いている明かりのすぐ下のマスを、上の段から順に押す。 */
function chaseLights(
  size: number,
  initialLights: LightsOffCellFlags,
): { lights: LightsOffCellFlags; actions: number[] } {
  const actions: number[] = [];
  let lights = initialLights;
  for (let cell = 0; cell < lights.length - size; cell += 1) {
    if (lights[cell]) {
      actions.push(cell + size);
      lights = pressLightsOffCell({ size }, lights, cell + size);
    }
  }
  return { lights, actions };
}

/** 上の段から追い、残ったら、残り方の表から上の段で押すマスを引いて、もう一度追う。 */
function followProcedure({ pooled, presses }: Problem): Action[] {
  const { board, initialLights } = pooled.problem;
  const first = chaseLights(board.size, initialLights);
  if (areAllLightsOff(first.lights)) {
    return first.actions;
  }
  const topPresses = presses.filter((cellIndex) => cellIndex < board.size);
  const second = chaseLights(
    board.size,
    topPresses.reduce<LightsOffCellFlags>(
      (lights, cellIndex) => pressLightsOffCell(board, lights, cellIndex),
      first.lights,
    ),
  );
  return [...first.actions, ...topPresses, ...second.actions];
}

function pressByGlance({ pooled }: Problem): Action[] | null {
  const { problem, identity, minimumPressCount } = pooled;
  const random = createProblemSeededRandom(`lights-off-score:${identity.seed}`);
  const actions: number[] = [];
  let lights: LightsOffCellFlags = problem.initialLights;
  while (!areAllLightsOff(lights)) {
    if (actions.length === minimumPressCount * guessPressLimitRatio) {
      return null;
    }
    const cellIndex = pickProblemValue(
      listMostCrossLikeCells(
        getLightsOffReadingBoard(problem.board.size),
        lights,
        actions.at(-1) ?? null,
        "ratio",
      ),
      random,
    );
    actions.push(cellIndex);
    lights = pressLightsOffCell(problem.board, lights, cellIndex);
  }
  return actions;
}

/** 読み切る人の速さの違い。 */
const readingPaces = [
  ["読み切って速い（0.7倍）", 0.7],
  ["読み切って標準", 1],
  ["読み切って遅い（1.7倍）", 1.7],
] as const;

const players: readonly Player[] = [
  ...readingPaces.map(
    ([name, pace]): Player => ({
      name,
      play: ({ presses, readingSeconds }) => ({
        actions: presses,
        seconds: readingSeconds * pace,
      }),
    }),
  ),
  {
    name: "標準で、押してすぐ戻す様子見を毎回する",
    play: ({ presses, readingSeconds }) => ({
      actions: presses.flatMap((cell) => [cell, cell, cell]),
      seconds: readingSeconds + presses.length * referenceSeconds.peek,
    }),
  },
  ...[1, 2, 3].map(
    (count): Player => ({
      name: `標準で、${count}回考え直す`,
      play: (problem) => ({
        actions: reconsider(problem, count),
        seconds: problem.readingSeconds + count * referenceSeconds.reconsider,
      }),
    }),
  ),
  {
    name: "標準で、半分押してから盤面を戻してやり直す",
    play: ({ presses, readingSeconds }) => {
      const half = Math.floor(presses.length / 2);
      return {
        actions: [...presses.slice(0, half), "restart", ...presses],
        seconds:
          readingSeconds +
          referenceSeconds.reconsider +
          half * referenceSeconds.press,
      };
    },
  },
  {
    name: "段ごとに押していく手順で解く（直し方の表を覚えている）",
    play: (problem) => {
      const actions = followProcedure(problem);
      return {
        actions,
        seconds:
          referenceSeconds.graspBoard +
          actions.length * referenceSeconds.mechanicalPress,
      };
    },
  },
  {
    name: "読まずに、いちばん十字らしいマスを押す",
    play: (problem) => {
      const actions = pressByGlance(problem);
      return (
        actions && {
          actions,
          seconds: actions.length * referenceSeconds.guessPress,
        }
      );
    },
  },
  {
    name: "覚えた答えをなぞる2回目",
    play: ({ presses }) => ({
      actions: presses,
      seconds:
        referenceSeconds.findSpot +
        presses.length * referenceSeconds.mechanicalPress,
    }),
  },
];

function getMedian(values: readonly number[]): number {
  return interpolatedQuantile(sortAscending(values), 0.5);
}

/** 製品のセッションに操作を流し、採点に使う事実を得る。 */
function playSession(
  { pooled }: Problem,
  actions: readonly Action[],
  seconds: number,
) {
  const finished = actions.reduce<LightsOffSession>(
    (session, action) =>
      action === "restart"
        ? restartLightsOffSession(session)
        : pressLightsOffSessionCell(session, action, seconds * 1000),
    createLightsOffSession(pooled.problem, 0),
  );
  const result = getLightsOffSessionResult(finished);
  if (result === null) {
    throw new Error(`${pooled.identity.seed}: 最後まで押しても消えない`);
  }
  return result;
}

function printPlayerTable(levels: readonly (readonly Problem[])[]): void {
  console.log(
    "## 解き方ごとの点（中央値。かっこは、最短より多い手数の中央値と、解けた割合）",
  );
  console.log(
    `| 解き方 | ${difficultyLevels.map(({ id }) => `L${id}`).join(" | ")} |`,
  );
  console.log(`|---|${difficultyLevels.map(() => "---").join("|")}|`);
  for (const { name, play } of players) {
    const cells = levels.map((own) => {
      const inputs = own.flatMap((problem) => {
        const played = play(problem);
        return played === null
          ? []
          : [
              {
                ...playSession(problem, played.actions, played.seconds),
                workload: problem.pooled,
              },
            ];
      });
      const score = getMedian(
        inputs.map((input) => calculateLightsOffPlayScore(input).total),
      );
      const extraMoveCount = getMedian(inputs.map(countLightsOffExtraMoves));
      const solvedShare = Math.round((100 * inputs.length) / own.length);
      return `${score.toFixed(0)}（${extraMoveCount}、${solvedShare}%）`;
    });
    console.log(`| ${name} | ${cells.join(" | ")} |`);
  }
}

/** 盤面把握・最短の1手・確かめる1マスの秒数。 */
type Formula = readonly [number, number, number];

function readFormulas(): Formula[] {
  const adopted = [
    LIGHTS_OFF_SPEED_INITIAL_RECOGNITION_MS,
    LIGHTS_OFF_SPEED_PER_MINIMUM_PRESS_MS,
    LIGHTS_OFF_SPEED_PER_CHECKED_CELL_MS,
  ].map((milliseconds) => milliseconds / 1000);
  const compared = (options.read("formulas") ?? defaultFormulas)
    .split(";")
    .map((text) => text.split(",").map(Number));
  return [adopted, ...compared].map((seconds) => {
    if (seconds.length !== 3 || !seconds.every(Number.isFinite)) {
      throw new RangeError(`--formulas の「${seconds}」は3つの数で書く`);
    }
    return seconds as unknown as Formula;
  });
}

function printFormulaTable(levels: readonly (readonly Problem[])[]): void {
  console.log("\n## 基準時間の式の比べ（L1〜L5。1行目が製品の式）");
  console.log(
    "| 式（秒） | 基準時間の中央値 | 基準÷見積もりの中央値 | レベルの中の順位相関 |",
  );
  console.log("|---|---|---|---|");
  for (const formula of readFormulas()) {
    const [initial, perPress, perCheckedCell] = formula;
    const getFullScoreSeconds = ({ pooled }: Problem) =>
      initial +
      perPress * pooled.minimumPressCount +
      perCheckedCell * pooled.checkedCellCount;
    const describe = (
      measure: (own: readonly Problem[]) => number,
      digits: number,
    ) => levels.map((own) => measure(own).toFixed(digits)).join(" / ");
    const cells = [
      describe((own) => getMedian(own.map(getFullScoreSeconds)), 0),
      describe(
        (own) =>
          getMedian(
            own.map(
              (problem) =>
                getFullScoreSeconds(problem) / problem.readingSeconds,
            ),
          ),
        2,
      ),
      describe(
        (own) =>
          correlateRanks(
            own.map(getFullScoreSeconds),
            own.map(({ readingSeconds }) => readingSeconds),
          ),
        2,
      ),
    ];
    console.log(`| ${formula.join("、")} | ${cells.join(" | ")} |`);
  }
  console.log(
    `見積もった時間の中央値（秒） ${levels.map((own) => getMedian(own.map(({ readingSeconds }) => readingSeconds))).join(" / ")}`,
  );
}

/** 盤を右へ90度回す。 */
function turnLights(size: number, lights: LightsOffCellFlags): boolean[] {
  return lights.map(
    (_, cellIndex) =>
      lights[
        (size - 1 - (cellIndex % size)) * size + Math.floor(cellIndex / size)
      ]!,
  );
}

/** 上の段から1回追うだけで消えるか。このとき、手順の手数は最短になる。 */
function isClearedByOneChase(size: number, initialLights: LightsOffCellFlags) {
  const { lights } = chaseLights(size, initialLights);
  return areAllLightsOff(lights);
}

function printOneChaseTable(levels: readonly (readonly Problem[])[]): void {
  console.log(
    "\n## 段ごとに押していく手順を1回追うだけで消える問題の割合（見えている向き / 4つの向きのどれか）",
  );
  levels.forEach((own, index) => {
    const cleared = own.map(({ pooled }) => {
      const { board, initialLights } = pooled.problem;
      let lights: LightsOffCellFlags = initialLights;
      return Array.from({ length: 4 }, () => {
        const isCleared = isClearedByOneChase(board.size, lights);
        lights = turnLights(board.size, lights);
        return isCleared;
      });
    });
    const toShare = (count: number) =>
      `${Math.round((100 * count) / own.length)}%`;
    console.log(
      `- L${index + 1}: ${toShare(cleared.filter(([first]) => first).length)} / ${toShare(cleared.filter((turns) => turns.includes(true)).length)}`,
    );
  });
}

const levels = difficultyLevels.map(({ id }) =>
  listLightsOffPoolEntries(id).map((entry) =>
    readProblem(id, toLightsOffPooledProblem(entry)),
  ),
);
printPlayerTable(levels);
printFormulaTable(levels);
printOneChaseTable(levels);
