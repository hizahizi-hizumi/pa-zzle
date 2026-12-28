import { difficultyLevels } from "@/games/difficulty";
import type { LightsOffDifficulty } from "@/games/lights-off/difficulty";
import {
  type CellSet,
  emptyCellSet,
  hasCell,
  listCells,
  toCellSet,
} from "@/games/lights-off/problem/generation/cell-set";
import {
  createLightsOffReader,
  type LightsOffReadingStep,
} from "@/games/lights-off/problem/generation/human-solver";
import { playLightsOffNaively } from "@/games/lights-off/problem/generation/naive-solver";
import { listLightsOffProcedures } from "@/games/lights-off/problem/generation/procedure";
import {
  createLightsOffReadingBoard,
  type LightsOffReadingBoard,
} from "@/games/lights-off/problem/generation/reading-board";
import {
  decodeLightsOffSolution,
  type LightsOffPooledProblem,
  listLightsOffPoolEntries,
  toLightsOffPooledProblem,
} from "@/games/lights-off/problem/problem-pool";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";
import {
  calculateLightsOffPlayScore,
  calculateLightsOffSpeedScoreRule,
  countLightsOffExtraMoves,
  getLightsOffScoredWorkload,
  LIGHTS_OFF_SPEED_INITIAL_RECOGNITION_MS,
  LIGHTS_OFF_SPEED_PER_IMAGINED_PRESS_MS,
  LIGHTS_OFF_SPEED_PER_MINIMUM_PRESS_MS,
  LIGHTS_OFF_SPEED_ZERO_SCORE_RATIO,
  type LightsOffScoredWorkload,
} from "@/games/lights-off/score";
import {
  createLightsOffSession,
  getLightsOffSessionResult,
  type LightsOffSession,
  pressLightsOffSessionCell,
  restartLightsOffSession,
} from "@/games/lights-off/session/session";
import { createProblemSeededRandom } from "@/games/problem-seed";
import { calculateSpeedScore, createSpeedScoreRule } from "@/games/score";
import { readToolOptions } from "../toolkit/options";
import {
  correlateRanks,
  interpolatedQuantile,
  sortAscending,
} from "../toolkit/statistics";

const usage = `Usage: bun run --cwd problem-pools analyze lights-off-score [options]

同梱の問題集で、解き方の違う人の点を製品の採点で求めて並べ、基準時間の式の候補を比べる。
かかる時間は人のプレイではなく、読みの道筋から見積もった値（このファイルの referenceSeconds）。係数を決め直すときと、問題集を作り直した
ときに流す。

Options:
  --per-level <n>      レベルごとに調べる問題数 (default: 全部)
  --formulas <f;...>   比べる基準時間の式。1つは「盤面把握,最少1マス,頭の中の1マス,いちばん重い所の1マス」の秒数
                       (default: ${"10,10,0,0;10,5,4,0;10,3,5,0;5,2,6,0;10,3,3,4"})`;

const defaultFormulas = "10,10,0,0;10,5,4,0;10,3,5,0;5,2,6,0;10,3,3,4";

const options = readToolOptions(usage, { values: ["per-level", "formulas"] });

/** 人の時間の見積もり。実際のプレイを測った値ではない。 */
const referenceSeconds = {
  graspBoard: 5,
  /** 段ごとに、手を付ける所を探す時間。 */
  findSpot: 3,
  /** 頭の中で1マス押して確かめる時間。先まで読むほど、途中の形を覚えておくのに時間がかかる。 */
  imaginePressByDepth: [0, 3, 4, 5],
  press: 1,
  /** 間違いに気づいて、読み直す時間。 */
  reconsider: 15,
  peek: 2,
  /** 手順のとおりに押すときと、覚えた答えをなぞるときの1回。 */
  mechanicalPress: 0.8,
  /** 見た目だけで押すときの1回。 */
  guessPress: 1.5,
} as const;

/** 押して試す人があきらめるまでの、押す回数。最少の数のこの倍まで。 */
const guessPressLimitRatio = 40;
/** 手順で解く人があきらめるまでの、押す回数。 */
const procedurePressLimit = 2000;

type Problem = {
  difficulty: LightsOffDifficulty;
  pooled: LightsOffPooledProblem;
  board: LightsOffReadingBoard;
  lights: CellSet;
  scored: LightsOffScoredWorkload;
  heaviestStepCost: number;
  steps: readonly LightsOffReadingStep[];
  readingSeconds: number;
};

/** 盤の操作。`"restart"` は盤面を戻す。 */
type Action = number | "restart";

/** 解き方ごとの、操作の並びとかかる時間。解けなければ `null`。 */
type Player = {
  name: string;
  play: (problem: Problem) => { actions: Action[]; seconds: number } | null;
};

function estimateReadingSeconds(
  steps: readonly LightsOffReadingStep[],
): number {
  const { graspBoard, findSpot, imaginePressByDepth, press } = referenceSeconds;
  return steps.reduce<number>(
    (seconds, { depth, cost, pressedCells }) =>
      seconds +
      findSpot +
      cost * imaginePressByDepth[depth]! +
      pressedCells.length * press,
    graspBoard,
  );
}

function readProblem(
  difficulty: LightsOffDifficulty,
  pooled: LightsOffPooledProblem,
): Problem {
  const { problem, minimumPressCount, workload } = pooled;
  const board = createLightsOffReadingBoard(problem.board);
  const lights = toCellSet(listFlaggedLightsOffCells(problem.initialLights));
  const { steps } = createLightsOffReader(board).trace(
    lights,
    minimumPressCount,
  );
  return {
    difficulty,
    pooled,
    board,
    lights,
    scored: getLightsOffScoredWorkload(minimumPressCount, workload),
    heaviestStepCost: workload.heaviestStepCost,
    steps,
    readingSeconds: estimateReadingSeconds(steps),
  };
}

function listReadPresses({ steps }: Problem): number[] {
  return steps.flatMap(({ pressedCells }) => pressedCells);
}

/** 読んだとおりに押すが、`count` 回だけ、違うマスを押して次へ進み、後から押し直す。 */
function reconsider(problem: Problem, count: number): Action[] {
  const presses = listReadPresses(problem);
  const wrongCells = listCells(problem.board.pressableCells)
    .filter((cellIndex) => !presses.includes(cellIndex))
    .slice(0, count);
  return presses.flatMap((cellIndex, index) => {
    const wrongCell = wrongCells[index];
    return wrongCell === undefined
      ? [cellIndex]
      : [wrongCell, cellIndex, wrongCell];
  });
}

/**
 * 点いている明かりのすぐ下のマスを上の段から順に押す手順。残ったら、手順では押さないマスの押し方を変えて追い直す。
 * - `knowsTable`: 残り方から、変える押し方が分かる。分からなければ、変えるマスの少ない順に試す。表は盤ごとに違うので、穴のある盤の
 *   表を覚えている人はいないとみなし、解けないことにする。
 */
function followProcedure(
  { board, lights, pooled }: Problem,
  knowsTable: boolean,
): Action[] | null {
  const { size, footprints, pressableCells } = board;
  const { skippedCells } = listLightsOffProcedures(board)[0]!;
  const { holeCellIndices } = pooled.problem.board;
  if (knowsTable && holeCellIndices.length > 0) {
    return null;
  }
  const actions: Action[] = [];
  let currentLights = lights;

  function press(cellIndex: number): void {
    actions.push(cellIndex);
    currentLights ^= footprints[cellIndex]!;
  }

  function chase(): void {
    for (const cellIndex of listCells(pressableCells)) {
      const next = cellIndex + size;
      if (hasCell(currentLights, cellIndex) && hasCell(pressableCells, next)) {
        press(next);
      }
    }
  }

  chase();
  if (currentLights === emptyCellSet) {
    return actions;
  }
  if (knowsTable) {
    const { flags } = decodeLightsOffSolution(pooled.identity.seed);
    listCells(
      toCellSet(listFlaggedLightsOffCells(flags)) & skippedCells,
    ).forEach(press);
    chase();
    return currentLights === emptyCellSet ? actions : null;
  }
  const freeCells = listCells(skippedCells);
  let chosen = emptyCellSet;
  for (const trial of listTrials(freeCells)) {
    listCells(chosen ^ trial).forEach(press);
    chosen = trial;
    chase();
    if (currentLights === emptyCellSet) {
      return actions;
    }
    if (actions.length > procedurePressLimit) {
      return null;
    }
  }
  return null;
}

/** `cells` から選ぶ組み合わせを、選ぶ数の少ない順に返す。 */
function* listTrials(cells: readonly number[]): Generator<CellSet> {
  function* choose(count: number, start: number): Generator<CellSet> {
    if (count === 0) {
      yield emptyCellSet;
      return;
    }
    for (let index = start; index <= cells.length - count; index += 1) {
      for (const rest of choose(count - 1, index + 1)) {
        yield rest | (1n << BigInt(cells[index]!));
      }
    }
  }
  for (let count = 1; count <= cells.length; count += 1) {
    yield* choose(count, 0);
  }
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
      play: (problem) => ({
        actions: listReadPresses(problem),
        seconds: problem.readingSeconds * pace,
      }),
    }),
  ),
  {
    name: "標準で、押してすぐ戻す様子見を毎回する",
    play: (problem) => {
      const presses = listReadPresses(problem);
      return {
        actions: presses.flatMap((cell) => [cell, cell, cell]),
        seconds:
          problem.readingSeconds + presses.length * referenceSeconds.peek,
      };
    },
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
    play: (problem) => {
      const presses = listReadPresses(problem);
      const half = Math.floor(presses.length / 2);
      return {
        actions: [...presses.slice(0, half), "restart", ...presses],
        seconds:
          problem.readingSeconds +
          referenceSeconds.reconsider +
          half * referenceSeconds.press,
      };
    },
  },
  ...(
    [
      ["手順で解く（直し方の表を覚えている）", true],
      ["手順で解く（表を知らず、順に試す）", false],
    ] as const
  ).map(
    ([name, knowsTable]): Player => ({
      name,
      play: (problem) => {
        const actions = followProcedure(problem, knowsTable);
        return (
          actions && {
            actions,
            seconds:
              referenceSeconds.graspBoard +
              actions.length * referenceSeconds.mechanicalPress,
          }
        );
      },
    }),
  ),
  {
    name: "多く減るマスから試して戻す",
    play: ({ board, lights, pooled }) => {
      const { minimumPressCount, identity } = pooled;
      const { solved, pressedCells } = playLightsOffNaively("trial-and-undo", {
        board,
        initialLights: lights,
        minimumPressCount,
        random: createProblemSeededRandom(`lights-off-score:${identity.seed}`),
        pressLimit: minimumPressCount * guessPressLimitRatio,
      });
      return solved
        ? {
            actions: [...pressedCells],
            seconds: pressedCells.length * referenceSeconds.guessPress,
          }
        : null;
    },
  },
  {
    name: "覚えた答えをなぞる2回目",
    play: (problem) => {
      const presses = listReadPresses(problem);
      return {
        actions: presses,
        seconds:
          referenceSeconds.findSpot +
          presses.length * referenceSeconds.mechanicalPress,
      };
    },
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
  const startedAt = 0;
  const finished = actions.reduce<LightsOffSession>(
    (session, action) =>
      action === "restart"
        ? restartLightsOffSession(session)
        : pressLightsOffSessionCell(session, action, seconds * 1000),
    createLightsOffSession(pooled.problem, startedAt),
  );
  const result = getLightsOffSessionResult(finished);
  if (result === null) {
    throw new Error(`${pooled.identity.seed}: 最後まで押しても消えない`);
  }
  return result;
}

function printPlayerTable(problems: readonly Problem[]): void {
  console.log(
    "## 解き方ごとの点（中央値。左が製品の採点、右が同じ基準時間で速さだけを100点満点にした採点。かっこは、最少より多い手数の中央値と、解けた割合）",
  );
  console.log(
    `| 解き方 | ${difficultyLevels.map(({ id }) => `L${id}`).join(" | ")} |`,
  );
  console.log(`|---|${difficultyLevels.map(() => "---").join("|")}|`);
  for (const { name, play } of players) {
    const cells = difficultyLevels.map(({ id }) => {
      const own = problems.filter(({ difficulty }) => difficulty === id);
      const scored = own.flatMap((problem) => {
        const played = play(problem);
        if (played === null) {
          return [];
        }
        const facts = playSession(problem, played.actions, played.seconds);
        return [
          {
            total: calculateLightsOffPlayScore({
              ...facts,
              workload: problem.scored,
            }).total,
            speedOnly: calculateSpeedScore(
              100,
              facts.elapsedMs,
              calculateLightsOffSpeedScoreRule(problem.scored),
            ),
            extraMoveCount: countLightsOffExtraMoves({
              ...facts,
              workload: problem.scored,
            }),
          },
        ];
      });
      const solvedShare = Math.round((100 * scored.length) / own.length);
      return scored.length === 0
        ? "—（0%）"
        : `${getMedian(scored.map(({ total }) => total)).toFixed(0)} / ${getMedian(scored.map(({ speedOnly }) => speedOnly)).toFixed(0)}（${getMedian(scored.map(({ extraMoveCount }) => extraMoveCount))}、${solvedShare}%）`;
    });
    console.log(`| ${name} | ${cells.join(" | ")} |`);
  }
}

type Formula = {
  label: string;
  /** 盤面把握・最少のマス・頭の中のマス・いちばん重い所のマスの秒数。 */
  seconds: readonly [number, number, number, number];
};

function readFormulas(): Formula[] {
  const adopted = [
    LIGHTS_OFF_SPEED_INITIAL_RECOGNITION_MS,
    LIGHTS_OFF_SPEED_PER_MINIMUM_PRESS_MS,
    LIGHTS_OFF_SPEED_PER_IMAGINED_PRESS_MS,
  ].map((milliseconds) => milliseconds / 1000);
  return [
    `${adopted.join(",")},0`,
    ...(options.read("formulas") ?? defaultFormulas).split(";"),
  ].map((text, index) => {
    const seconds = text.split(",").map(Number);
    if (seconds.length !== 4 || !seconds.every(Number.isFinite)) {
      throw new RangeError(`--formulas の「${text}」は4つの数で書く`);
    }
    return {
      label: index === 0 ? `製品 ${text}` : text,
      seconds: seconds as unknown as Formula["seconds"],
    };
  });
}

function listTerms({ seconds }: Formula, problem: Problem): number[] {
  const { minimumPressCount, imaginedPressCount } = problem.scored;
  const [initial, perPress, perImagined, perHeaviest] = seconds;
  return [
    initial,
    perPress * minimumPressCount,
    perImagined * imaginedPressCount,
    perHeaviest * problem.heaviestStepCost,
  ];
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function printFormulaTable(problems: readonly Problem[]): void {
  console.log(
    "\n## 基準時間の式の比べ（L1〜L5 の中央値。同じ腕前の人は、見積もった時間に、全問の基準÷見積もりの中央値の1.5倍を掛けた人）",
  );
  console.log(
    "| 式（秒） | 基準時間 | 基準÷見積もり | レベルの中の順位相関 | 同じ腕前の人の速さの点（40点満点） | 項の割合（把握・最少・頭の中・重い所） | 操作だけの時間が基準に占める割合の最大 |",
  );
  console.log("|---|---|---|---|---|---|---|");
  const levels = difficultyLevels.map(({ id }) =>
    problems.filter(({ difficulty }) => difficulty === id),
  );
  const perLevel = (measure: (own: readonly Problem[]) => number) =>
    levels.map(measure);
  for (const formula of readFormulas()) {
    const getFullScoreSeconds = (problem: Problem) =>
      sum(listTerms(formula, problem));
    const getRatio = (problem: Problem) =>
      getFullScoreSeconds(problem) / problem.readingSeconds;
    const pace = getMedian(problems.map(getRatio)) * 1.5;
    const cells = [
      perLevel((own) => getMedian(own.map(getFullScoreSeconds)))
        .map((value) => value.toFixed(0))
        .join(" / "),
      perLevel((own) => getMedian(own.map(getRatio)))
        .map((value) => value.toFixed(2))
        .join(" / "),
      perLevel((own) =>
        correlateRanks(
          own.map(getFullScoreSeconds),
          own.map(({ readingSeconds }) => readingSeconds),
        ),
      )
        .map((value) => value.toFixed(2))
        .join(" / "),
      perLevel((own) =>
        getMedian(
          own.map((problem) =>
            calculateSpeedScore(
              40,
              problem.readingSeconds * pace,
              createSpeedScoreRule(
                getFullScoreSeconds(problem),
                LIGHTS_OFF_SPEED_ZERO_SCORE_RATIO,
              ),
            ),
          ),
        ),
      ).join(" / "),
      levels
        .map((own) =>
          formula.seconds
            .map((_, term) =>
              getMedian(
                own.map(
                  (problem) =>
                    listTerms(formula, problem)[term]! /
                    getFullScoreSeconds(problem),
                ),
              )
                .toFixed(2)
                .slice(1),
            )
            .join("·"),
        )
        .join(" / "),
      perLevel((own) =>
        Math.max(
          ...own.map(
            (problem) =>
              (problem.scored.minimumPressCount * referenceSeconds.press) /
              getFullScoreSeconds(problem),
          ),
        ),
      )
        .map((value) => `${(100 * value).toFixed(0)}%`)
        .join(" / "),
    ];
    console.log(`| ${formula.label} | ${cells.join(" | ")} |`);
  }
  console.log(
    `見積もった時間の中央値（秒） ${perLevel((own) => getMedian(own.map(({ readingSeconds }) => readingSeconds))).join(" / ")}`,
  );
}

const perLevel = options.readPositiveInteger(
  "per-level",
  Number.MAX_SAFE_INTEGER,
);
const problems = difficultyLevels.flatMap(({ id }) =>
  listLightsOffPoolEntries(id)
    .slice(0, perLevel)
    .map((entry) => readProblem(id, toLightsOffPooledProblem(entry))),
);
printPlayerTable(problems);
printFormulaTable(problems);
