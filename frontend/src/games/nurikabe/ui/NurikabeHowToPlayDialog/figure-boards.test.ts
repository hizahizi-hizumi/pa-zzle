import {
  type NurikabeBoard,
  parseNurikabePosition,
} from "@/games/nurikabe/puzzle/board";
import {
  findNurikabeRuleViolations,
  isNurikabeSolved,
  type NurikabeRuleViolations,
} from "@/games/nurikabe/puzzle/rules";
import { paintNurikabeCell } from "@/games/nurikabe/puzzle/transitions";
import {
  endNurikabeSessionStroke,
  startNurikabeSessionStroke,
} from "@/games/nurikabe/session/session";
import {
  createNurikabeExampleSession,
  findNurikabeExampleHint,
  judgeNurikabeExample,
  type NurikabeExampleRule,
} from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/example-board";
import {
  alternationOperationExample,
  connectedSeaRuleExamples,
  goalRows,
  islandSizeRuleExamples,
  type NurikabeHowToPlayExample,
  type NurikabeHowToPlayExamplePair,
  numberlessIslandRuleExamples,
  seaBlockRuleExamples,
  secondaryAlternationOperationExample,
  singleClueRuleExamples,
  traceOperationExample,
  undecidedMistakeExamples,
} from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/figure-boards";

function listViolationKinds({ rows }: NurikabeHowToPlayExample) {
  const { clueGrid, board } = parseNurikabePosition(rows);
  return listBrokenKinds(findNurikabeRuleViolations(clueGrid, board));
}

function listBrokenKinds(violations: NurikabeRuleViolations): string[] {
  return Object.entries(violations).flatMap(([kind, cells]) =>
    cells.length > 0 ? [kind] : [],
  );
}

function listBoardsAlongHints(
  example: NurikabeHowToPlayExample,
): NurikabeBoard[] {
  let session = createNurikabeExampleSession(example);
  const boards: NurikabeBoard[] = [];
  for (let press = 0; press < (example.hint?.cells.length ?? 0); press += 1) {
    const hint = findNurikabeExampleHint(example, session.puzzleState, null);
    if (hint?.kind !== "press") {
      break;
    }
    const pressedAt = press * 1_000;
    session = endNurikabeSessionStroke(
      startNurikabeSessionStroke(session, hint.cell, hint.button, pressedAt),
      pressedAt,
    );
    boards.push(session.puzzleState);
  }
  return boards;
}

function listViolationKindsAlongHints(
  example: NurikabeHowToPlayExample,
): string[][] {
  const { clueGrid } = parseNurikabePosition(example.rows);
  return listBoardsAlongHints(example).map((board) =>
    listBrokenKinds(findNurikabeRuleViolations(clueGrid, board)),
  );
}

const rulePairs: readonly [
  NurikabeExampleRule,
  NurikabeHowToPlayExamplePair,
  string,
][] = [
  ["islandSize", islandSizeRuleExamples, "undersizedIslandCells"],
  ["singleClue", singleClueRuleExamples, "crowdedIslandCells"],
  ["numberlessIsland", numberlessIslandRuleExamples, "numberlessIslandCells"],
  ["connectedSea", connectedSeaRuleExamples, "isolatedSeaCells"],
  ["seaBlock", seaBlockRuleExamples, "seaBlockCorners"],
];

describe.each(rulePairs)("ルールの例の対 %s", (rule, pair, violatedKind) => {
  test("ルールに合う形と合わない形の順に並ぶこと", () => {
    const verdicts = pair.map(({ rows }) => {
      const { clueGrid, board } = parseNurikabePosition(rows);
      return judgeNurikabeExample(clueGrid, board, rule).verdict;
    });

    expect(verdicts).toEqual(["allowed", "disallowed"]);
  });

  test("ルールに合う形は、空白を庭とみなすと、本番のクリアの判定で解き終えた盤面であること", () => {
    const { clueGrid, board } = parseNurikabePosition(pair[0].rows);

    const solved = isNurikabeSolved(clueGrid, board);

    expect(solved).toBe(true);
  });

  test("ルールに合わない形は、例が教えるルールだけに反すること", () => {
    const kinds = listViolationKinds(pair[1]);

    expect(kinds).toEqual([violatedKind]);
  });

  test("ルールに合わない形の手がかりを最後まで押すと、途中で違反が出ずに、ルールに合う形で解き終えること", () => {
    const { clueGrid } = parseNurikabePosition(pair[1].rows);
    const boards = listBoardsAlongHints(pair[1]);
    const kinds = listViolationKindsAlongHints(pair[1]);
    const lastBoard = boards.at(-1);
    const solved =
      lastBoard !== undefined && isNurikabeSolved(clueGrid, lastBoard);

    expect(kinds.flat()).toEqual([]);
    expect(solved).toBe(true);
  });
});

describe("undecidedMistakeExamples", () => {
  const [undecided, decided] = undecidedMistakeExamples;

  test("同じ広さの庭でも、空白のままなら違反が出ず、庭の印を付けると違反が出ること", () => {
    const kinds = [undecided, decided].map(listViolationKinds);

    expect(kinds).toEqual([[], ["oversizedIslandCells"]]);
    expect(decided.rows.join("/").replaceAll("+", ".")).toBe(
      undecided.rows.join("/"),
    );
  });

  test("違反の出ない方は、手がかりの空白に壁を塗ると解き終えた盤面になること", () => {
    const { clueGrid, board } = parseNurikabePosition(undecided.rows);
    const hintedCell = undecided.hint?.cells[0] ?? -1;

    const solved = isNurikabeSolved(
      clueGrid,
      paintNurikabeCell(clueGrid, board, hintedCell, "sea"),
    );

    expect(solved).toBe(true);
  });
});

describe("操作の例", () => {
  test.each([
    ["alternationOperationExample", alternationOperationExample],
    [
      "secondaryAlternationOperationExample",
      secondaryAlternationOperationExample,
    ],
  ])(
    "%s は、手がかりのとおりに2回押す間、どのルールにも反しないこと",
    (_, example) => {
      const kinds = listViolationKindsAlongHints(example);

      expect(kinds).toEqual([[], []]);
    },
  );

  test("traceOperationExample は、なぞり終えた盤面でどのルールにも反しないこと", () => {
    const [firstRow = "", ...rows] = traceOperationExample.rows;
    const kinds = listViolationKinds({
      rows: [firstRow.replaceAll(".", "#"), ...rows],
    });

    expect(kinds).toEqual([]);
  });
});

describe("goalRows", () => {
  test("本番のクリアの判定で解き終えた盤面であること", () => {
    const { clueGrid, board } = parseNurikabePosition(goalRows);

    const solved = isNurikabeSolved(clueGrid, board);

    expect(solved).toBe(true);
  });
});
