import { readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createProblemId } from "@pa-zzle/shared/problem-id";
import {
  findRecordProblemPlayDestination,
  gameCatalog,
} from "@/app/game-integration/game-catalog";
import { PLAY_SCORE_METRIC_ID } from "@/features/records/play-record-definition";
import type { ZukanProblem } from "@/features/zukan/zukan-collection";
import {
  collectZukanLevelFeatures,
  type ZukanFeatureOption,
} from "@/features/zukan/zukan-filter";
import { type DifficultyLevel, difficultyLevels } from "@/games/difficulty";
import { createMinesweeperPlayRecord } from "@/games/minesweeper/play-record";
import { selectMinesweeperProblemForDifficulty } from "@/games/minesweeper/problem-selection";

vi.mock("@/lib/internal-diagnostics", () => ({
  internalDiagnosticsAvailable: false,
  buildRevision: null,
}));

// 詰めリバーシは、プレイ画面と記録をつないだ段でゲームカタログへ載せる。
const gamesNotInCatalogYet = ["tsume-reversi"];

describe("gameCatalog", () => {
  // Vite は `new URL(..., import.meta.url)` を配信用の URL へ書き換え、jsdom では http の URL になるので、ファイルのパスから求める。
  const gamesDirectory = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../../games",
  );
  const concreteGames = readdirSync(gamesDirectory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => !gamesNotInCatalogYet.includes(name))
    .sort();

  test("src/games の全ゲームを1つずつ持つこと", () => {
    const gameIds = gameCatalog.map((game) => game.id).sort();

    expect(gameIds).toEqual(concreteGames);
  });

  test("どのゲームの記録定義も、高いほど良い評価点の指標を持つこと", () => {
    const scoreMetricDirections = gameCatalog.map(
      (game) =>
        game.playRecordDisplay.definition.personalBestMetrics.find(
          (metric) => metric.id === PLAY_SCORE_METRIC_ID,
        )?.direction,
    );

    expect(scoreMetricDirections).toEqual(gameCatalog.map(() => "higher"));
  });

  test.each(gameCatalog.map((game) => [game.id, game] as const))(
    "%s が、全難易度の問題集の問題IDを重複なく返すこと",
    (_, game) => {
      const problemIds = difficultyLevels.flatMap(({ id }) =>
        game.listPoolProblemIds(id),
      );

      expect(new Set(problemIds).size).toBe(problemIds.length);
    },
  );

  test.each(gameCatalog.map((game) => [game.id, game] as const))(
    "%s が、各難易度の問題集の問題に特徴を返し、問題集に無い問題 ID には null を返すこと",
    (_, game) => {
      const featureCounts = difficultyLevels.map(({ id }) => {
        const [problemId] = game.listPoolProblemIds(id);
        return problemId === undefined
          ? 0
          : (game.describePoolProblem(id, problemId)?.length ?? 0);
      });
      const unknown = game.describePoolProblem("1", "unknown");

      expect(featureCounts.every((count) => count > 0)).toBe(true);
      expect(unknown).toBeNull();
    },
  );

  test("漢字を含む名前のゲームには、検索で当てる読みがあること", () => {
    const unreadableNames = gameCatalog
      .filter(({ name }) => /\p{Script=Han}/u.test(name))
      .filter(
        ({ searchWords = [] }) =>
          !searchWords.some((word) => !/\p{Script=Han}/u.test(word)),
      )
      .map(({ name }) => name);

    expect(unreadableNames).toEqual([]);
  });

  describe("silhouette", () => {
    const knownPaints = ["none", "currentColor", "var(--game-spine-face)"];
    const silhouettes = gameCatalog.map(
      ({ id, silhouette }) => [id, silhouette] as const,
    );

    function parse(svg: string): Element {
      return new DOMParser().parseFromString(svg, "image/svg+xml")
        .documentElement;
    }

    test.each(silhouettes)(
      "%s の影絵が、背表紙の幅と地面に合う座標で描かれていること",
      (_, silhouette) => {
        const viewBox = parse(silhouette).getAttribute("viewBox");

        expect(viewBox).toBe("-25.5 -90 51 92");
      },
    );

    test.each(silhouettes)(
      "%s の影絵が、背表紙の側で決まる色だけで塗られていること",
      (_, silhouette) => {
        const picture = parse(silhouette);
        const unknownPaints = [picture, ...picture.querySelectorAll("*")]
          .flatMap((shape) =>
            ["fill", "stroke"].flatMap(
              (name) => shape.getAttribute(name) ?? [],
            ),
          )
          .filter((paint) => !knownPaints.includes(paint));

        expect(unknownPaints).toEqual([]);
      },
    );
  });
});

describe("problemFeatureFilter", () => {
  function writeOption(option: ZukanFeatureOption): string {
    if (option.kind === "board-size") {
      return `${option.rows}x${option.columns}`;
    }
    return option.min === option.max
      ? String(option.min)
      : `${option.min}-${option.max}`;
  }
  function listLevelFeatureOptions(
    gameId: string,
    difficulty: DifficultyLevel,
  ) {
    const game = gameCatalog.find(({ id }) => id === gameId);
    const problems = (game?.listPoolProblemIds(difficulty) ?? []).map(
      (problemId, index): ZukanProblem => ({
        kind: "unsolved",
        number: index + 1,
        difficulty,
        problemId,
        attempted: false,
      }),
    );
    const { axes } = collectZukanLevelFeatures(
      problems,
      game?.problemFeatureFilter.axes ?? [],
      (problem) =>
        game?.problemFeatureFilter.findPoolProblemValues(
          difficulty,
          problem.problemId,
        ) ?? null,
    );
    return axes.map(({ axisId, options }) => [
      game?.problemFeatureFilter.axes.find(({ id }) => id === axisId)?.display
        .label,
      options.map(writeOption),
    ]);
  }
  const cases = [
    [
      "water-sort",
      "4",
      [
        ["印", ["4", "5", "6", "8", "9", "10", "11"]],
        ["空の試験管", ["1", "2"]],
      ],
    ],
    [
      "minesweeper",
      "4",
      [
        ["盤面", ["12x10", "12x12", "14x10", "14x12", "16x12"]],
        ["地雷", ["20-24", "25-29", "30-34"]],
      ],
    ],
    [
      "parking-jam",
      "3",
      [
        ["駐車場", ["6x6", "8x6", "8x8"]],
        ["車", ["8", "11", "14"]],
        ["柱", ["0", "1"]],
      ],
    ],
    ["slide-puzzle", "3", []],
    ["nanpure", "3", [["初期数字", ["23", "24", "25", "26", "27"]]]],
    ["takuzu", "2", [["初期配置", ["16-17", "18-20", "21-23", "24"]]]],
    [
      "reflection",
      "4",
      [
        ["盤面", ["7x7", "8x8", "9x9"]],
        ["ピース", ["8-11", "12-15", "16-18"]],
      ],
    ],
    [
      "tsume-shogi",
      "2",
      [
        ["手数", ["3", "5"]],
        ["持駒", ["0", "1", "2"]],
        ["盤上の駒", ["3", "4", "5", "6", "7", "8", "9"]],
      ],
    ],
    [
      "magic-square",
      "3",
      [
        ["盤面", ["5x5", "6x6"]],
        ["最初の数", ["9", "10-11", "12-13", "17", "18-19", "20-21"]],
        ["空きだけの列", ["0", "1", "2", "3"]],
      ],
    ],
  ] as const;

  test.each(cases)(
    "%s のレベル %s の問題集にある特徴の値から、軸ごとの選択肢を作り、8種類を超える数は幅でまとめること",
    (gameId, difficulty, expected) => {
      const options = listLevelFeatureOptions(gameId, difficulty);

      expect(options).toEqual(expected);
    },
  );
});

describe("findRecordProblemPlayDestination", () => {
  const problem = selectMinesweeperProblemForDifficulty("1", "records");
  const record = createMinesweeperPlayRecord({
    difficulty: "1",
    problemIdentity: problem.identity,
    startedAt: 1_000,
    completedAt: 121_000,
    result: { elapsedMs: 120_000, mistakeCount: 0, minimumOpenCount: 10 },
  });
  const unknownGameRecord = { ...record, gameId: "unknown-game" };

  test("記録のゲームのプレイ画面と、記録の難易度・問題IDを返すこと", () => {
    const destination = findRecordProblemPlayDestination(record);

    expect(destination).toEqual({
      gameId: "minesweeper",
      difficulty: "1",
      problemId: createProblemId(problem.identity),
    });
  });

  test("今のアプリに無いゲームの記録には null を返すこと", () => {
    const destination = findRecordProblemPlayDestination(unknownGameRecord);

    expect(destination).toBeNull();
  });
});
