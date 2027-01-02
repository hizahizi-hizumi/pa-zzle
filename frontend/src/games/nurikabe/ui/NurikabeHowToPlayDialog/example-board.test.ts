import type { NurikabeOperation } from "@/games/nurikabe/play/stroke-operation";
import { parseNurikabePosition } from "@/games/nurikabe/puzzle/board";
import { startNurikabeSessionStroke } from "@/games/nurikabe/session/session";
import {
  createNurikabeExampleSession,
  findNurikabeExampleHint,
  judgeNurikabeExample,
  keepNurikabeExamplePlaying,
} from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/example-board";
import type { NurikabeHowToPlayExample } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/figure-boards";

describe("createNurikabeExampleSession", () => {
  test("例の盤面から始まるプレイ中のセッションを作ること", () => {
    const session = createNurikabeExampleSession({ rows: ["2+#", "##."] });

    expect(session.status).toBe("playing");
    expect(session.puzzleState.cells).toEqual([
      "island",
      "island",
      "sea",
      "sea",
      "sea",
      "blank",
    ]);
  });
});

describe("keepNurikabeExamplePlaying", () => {
  const almostSolved = createNurikabeExampleSession({ rows: ["2+.", "###"] });

  test("ルールを全部満たしてクリアになったセッションを、続けて触れるプレイ中に戻すこと", () => {
    const cleared = startNurikabeSessionStroke(almostSolved, 2, "primary", 1);

    const session = keepNurikabeExamplePlaying(cleared);

    expect(cleared.status).toBe("cleared");
    expect(session).toMatchObject({ status: "playing", clearedAt: null });
    expect(session.puzzleState).toBe(cleared.puzzleState);
  });
});

describe("judgeNurikabeExample", () => {
  const cases = [
    ["例が教えるルールに合う盤面", ["2+#", "###"], "allowed", null],
    [
      "例が教えるルールに反する盤面",
      ["2++", "###"],
      "disallowed",
      { kind: "oversizedIslandCells", ofRule: true },
    ],
    [
      "ほかのルールに反する盤面",
      ["2+#", "##+"],
      "disallowed",
      { kind: "numberlessIslandCells", ofRule: false },
    ],
    [
      "空白が残って庭の広さが決まらない盤面",
      ["2..", "###"],
      "incomplete",
      null,
    ],
    [
      "例が教えるルールには合い、数字の無い空白が残る盤面",
      ["2.#", "##."],
      "incomplete",
      null,
    ],
    ["空白のままでちょうどの広さに閉じた盤面", ["2.#", "###"], "allowed", null],
  ] as const;

  test.each(cases)(
    "%sを、庭の広さのルールの例として判定すること",
    (_, rows, verdict, violation) => {
      const { clueGrid, board } = parseNurikabePosition(rows);

      const judgement = judgeNurikabeExample(clueGrid, board, "islandSize");

      expect(judgement).toEqual({ verdict, violation });
    },
  );
});

describe("findNurikabeExampleHint", () => {
  const pressExample: NurikabeHowToPlayExample = {
    rows: ["...2"],
    hint: { kind: "press", cells: [0, 0], button: "primary" },
  };
  const traceExample: NurikabeHowToPlayExample = {
    rows: ["..+.", "3..."],
    hint: { kind: "trace", cells: [0, 1, 2, 3] },
  };

  const twoCellExample: NurikabeHowToPlayExample = {
    rows: ["...2"],
    hint: { kind: "press", cells: [0, 1], button: "primary" },
  };

  const press = { kind: "press", cell: 0, button: "primary" };
  const cases = [
    ["触る前の押す例", pressExample, ["...2"], press],
    ["手がかりのマスを1回押した例", pressExample, ["#..2"], press],
    ["手がかりと違う姿にした例", pressExample, ["+..2"], null],
    ["手がかりと違うマスを押した例", pressExample, [".#.2"], null],
    [
      "2つのマスを順に押す例の1つ目を押した例",
      twoCellExample,
      ["#..2"],
      { ...press, cell: 1 },
    ],
    [
      "2つのマスを順に押す例を手がかりのとおりに押し終えた例",
      twoCellExample,
      ["##.2"],
      null,
    ],
    [
      "触る前のなぞる例",
      traceExample,
      ["..+.", "3..."],
      { kind: "trace", cells: [0, 1, 2, 3] },
    ],
    [
      "始めのマスだけを押したなぞる例",
      traceExample,
      ["#.+.", "3..."],
      { kind: "trace", cells: [0, 1, 2, 3] },
    ],
    [
      "途中までなぞったなぞる例",
      traceExample,
      ["##+.", "3..."],
      { kind: "trace", cells: [1, 2, 3] },
    ],
    ["なぞり終えた例", traceExample, ["##+#", "3..."], null],
  ] as const;

  test.each(cases)("%sで、次に触る所を返すこと", (_, example, rows, hint) => {
    const { board } = parseNurikabePosition(rows);

    const found = findNurikabeExampleHint(example, board, null);

    expect(found).toEqual(hint);
  });

  const rejected: NurikabeOperation = { id: 1, type: "rejected", cellIndex: 3 };

  test("数字のマスを押して弾かれた後は、手がかりを出さないこと", () => {
    const { board } = parseNurikabePosition(pressExample.rows);

    const found = findNurikabeExampleHint(pressExample, board, rejected);

    expect(found).toBeNull();
  });
});
