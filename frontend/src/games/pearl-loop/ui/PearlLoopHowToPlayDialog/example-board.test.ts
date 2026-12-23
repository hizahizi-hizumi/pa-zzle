import { findPearlLoopEdgeBetween } from "@/games/pearl-loop/puzzle/grid";
import {
  beginPearlLoopSessionStroke,
  endPearlLoopSessionStroke,
  movePearlLoopSessionStroke,
  type PearlLoopSession,
  tapPearlLoopSessionEdge,
} from "@/games/pearl-loop/session/session";
import {
  createPearlLoopExampleBoard,
  findPearlLoopExampleHint,
  isPearlLoopExampleChanged,
  judgePearlLoopExample,
  operatePearlLoopExample,
  type PearlLoopExampleBoard,
  type PearlLoopExampleRule,
} from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/example-board";
import {
  blackRuleExamples,
  branchRuleExamples,
  crossOperationExample,
  drawOperationExample,
  eraseOperationExample,
  extendOperationExample,
  leftoverRuleExample,
  loopRuleExamples,
  type PearlLoopHowToPlayExample,
  type PearlLoopHowToPlayHint,
  removeOperationExample,
  whiteRuleExamples,
} from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/figure-boards";

function trace(cells: readonly number[]) {
  return function traceCells(session: PearlLoopSession): PearlLoopSession {
    const [start = 0, ...others] = cells;
    return endPearlLoopSessionStroke(
      others.reduce(
        (traced, cell) => movePearlLoopSessionStroke(traced, cell, 0),
        beginPearlLoopSessionStroke(session, start),
      ),
    );
  };
}

function followHint(
  example: PearlLoopExampleBoard,
  hint: PearlLoopHowToPlayHint,
): PearlLoopExampleBoard {
  if (hint.kind === "press") {
    return operatePearlLoopExample(example, (session) =>
      tapPearlLoopSessionEdge(session, hint.edge, 0),
    );
  }
  const { from, to } = hint;
  const step =
    (to - from) % example.definition.board.columns === 0
      ? example.definition.board.columns
      : 1;
  const cells = Array.from(
    { length: (to - from) / step + 1 },
    (_, index) => from + index * step,
  );
  return operatePearlLoopExample(example, trace(cells));
}

/** 手がかりが出なくなるか、最初の盤面に戻るまで、手がかりどおりに触った盤面の並び。 */
function followHints(
  definition: PearlLoopHowToPlayExample,
): PearlLoopExampleBoard[] {
  const boards = [createPearlLoopExampleBoard(definition)];
  for (;;) {
    const current = boards.at(-1)!;
    const hint = findPearlLoopExampleHint(current);
    if (hint === null) {
      return boards;
    }
    const next = followHint(current, hint);
    boards.push(next);
    if (!isPearlLoopExampleChanged(next)) {
      return boards;
    }
  }
}

describe("judgePearlLoopExample", () => {
  const [blackAllowed, blackDisallowed] = blackRuleExamples;
  const [whiteAllowed, whiteDisallowed] = whiteRuleExamples;
  const [loopAllowed, loopDisallowed] = loopRuleExamples;
  const [branchAllowed, branchDisallowed] = branchRuleExamples;
  const allowed = { verdict: "allowed" };
  const incomplete = { verdict: "incomplete" };

  function disallow(ruleReason: string) {
    return { verdict: "disallowed", ruleReason };
  }

  test.each<
    [string, PearlLoopHowToPlayExample, PearlLoopExampleRule, unknown[]]
  >([
    ["黒い真珠のできる例", blackAllowed!, "pearl", [allowed]],
    [
      "黒い真珠のできない例",
      blackDisallowed!,
      "pearl",
      [disallow("次で曲がっている"), incomplete, allowed],
    ],
    ["白い真珠のできる例", whiteAllowed!, "pearl", [allowed]],
    [
      "白い真珠のできない例",
      whiteDisallowed!,
      "pearl",
      [disallow("前も次もまっすぐ"), incomplete, allowed],
    ],
    ["輪のできる例", loopAllowed!, "loop", [allowed]],
    ["輪のできない例", loopDisallowed!, "loop", [disallow("真珠が残っている")]],
    ["枝分かれのできる例", branchAllowed!, "loop", [allowed]],
    [
      "枝分かれのできない例",
      branchDisallowed!,
      "loop",
      [disallow("枝分かれしている"), allowed],
    ],
    [
      "糸が残った例",
      leftoverRuleExample,
      "loop",
      [disallow("糸が残っている"), allowed],
    ],
  ])(
    "%s を、手がかりどおりに触るたびに今の盤面で判定すること",
    (_, definition, rule, expected) => {
      const judgements = followHints(definition).map((example) =>
        judgePearlLoopExample(example, rule),
      );

      expect(judgements).toEqual(expected);
    },
  );

  test.each<
    [
      string,
      PearlLoopHowToPlayExample,
      PearlLoopExampleRule,
      readonly number[],
      unknown,
    ]
  >([
    [
      "黒い真珠の隣で枝分かれさせる",
      blackAllowed!,
      "pearl",
      [1, 4],
      { verdict: "disallowed", reason: "枝分かれしている" },
    ],
    [
      "白い真珠を横へも通す",
      whiteAllowed!,
      "pearl",
      [6, 7],
      { verdict: "disallowed", reason: "枝分かれしている" },
    ],
    [
      "輪を切って途中に戻す",
      loopAllowed!,
      "loop",
      [3, 6],
      { verdict: "incomplete" },
    ],
  ])("%s と、判定を出し直すこと", (_, definition, rule, cells, expected) => {
    const touched = operatePearlLoopExample(
      createPearlLoopExampleBoard(definition),
      trace(cells),
    );

    const judgement = judgePearlLoopExample(touched, rule);

    expect(judgement).toEqual(expected);
  });

  test("真珠を輪につないでも、ほかの糸が残っていれば、できるにしないこと", () => {
    const loopWithLeftover = [trace([0, 1]), trace([4, 7, 10, 13, 12])].reduce(
      operatePearlLoopExample,
      createPearlLoopExampleBoard(whiteAllowed!),
    );

    const judgement = judgePearlLoopExample(loopWithLeftover, "pearl");

    expect(judgement).toEqual({
      verdict: "disallowed",
      reason: "糸が残っている",
    });
  });

  test("曲がらずに通した黒い真珠と、曲げた白い真珠のわけを言うこと", () => {
    const blackBoard = {
      ...blackAllowed!,
      board: {
        ...blackAllowed!.board,
        pearls: [null, "black", ...Array(7).fill(null)],
      },
    } as PearlLoopHowToPlayExample;
    const whiteBoard = {
      ...whiteAllowed!,
      board: {
        ...whiteAllowed!.board,
        pearls: [null, null, null, "white", ...Array(11).fill(null)],
      },
    } as PearlLoopHowToPlayExample;

    const judgements = [blackBoard, whiteBoard].map((definition) =>
      judgePearlLoopExample(createPearlLoopExampleBoard(definition), "pearl"),
    );

    expect(judgements).toEqual([
      disallow("曲がっていない"),
      disallow("真珠で曲がっている"),
    ]);
  });
});

describe("操作の例", () => {
  test.each([
    ["引く", drawOperationExample, [0, 2]],
    ["延ばす", extendOperationExample, [2, 3]],
    ["なぞって消す", eraseOperationExample, [3, 1]],
    ["押して消す", removeOperationExample, [3, 2]],
  ])(
    "%s 例が、手がかりどおりに触ると糸の数を変えること",
    (_, definition, expected) => {
      const threadCounts = followHints(definition).map(
        ({ session }) =>
          session.puzzleState.filter((state) => state === "thread").length,
      );

      expect(threadCounts).toEqual(expected);
    },
  );

  test("×の例が、続けて押すと×を付けて消し、手がかりを最初に戻すこと", () => {
    const boards = followHints(crossOperationExample);

    const crossCounts = boards.map(
      ({ session }) =>
        session.puzzleState.filter((state) => state === "cross").length,
    );

    expect(crossCounts).toEqual([0, 1, 0]);
    expect(findPearlLoopExampleHint(boards.at(-1)!)).toEqual(
      crossOperationExample.hints[0]?.hint,
    );
  });
});

describe("findPearlLoopExampleHint", () => {
  const start = createPearlLoopExampleBoard(drawOperationExample);

  test("なぞっている間は出さないこと", () => {
    const tracing = operatePearlLoopExample(start, (session) =>
      beginPearlLoopSessionStroke(session, 4),
    );

    const hint = findPearlLoopExampleHint(tracing);

    expect(hint).toBeNull();
  });

  test("手がかりと違う手の後は出さず、元の形に戻すとまた出すこと", () => {
    const edge = findPearlLoopEdgeBetween(drawOperationExample.board, 0, 1)!;
    const press = (session: PearlLoopSession) =>
      tapPearlLoopSessionEdge(session, edge, 0);
    const away = operatePearlLoopExample(start, press);

    const hints = [away, operatePearlLoopExample(away, press)].map(
      findPearlLoopExampleHint,
    );

    expect(hints).toEqual([null, drawOperationExample.hints[0]?.hint]);
  });
});

describe("operatePearlLoopExample", () => {
  const start = createPearlLoopExampleBoard(leftoverRuleExample);
  const leftoverEdge = findPearlLoopEdgeBetween(
    leftoverRuleExample.board,
    3,
    7,
  )!;

  test("最初から余っている糸は、ほかの所を触っても揺らさないこと", () => {
    const touched = operatePearlLoopExample(start, (session) =>
      tapPearlLoopSessionEdge(
        session,
        findPearlLoopEdgeBetween(leftoverRuleExample.board, 7, 11)!,
        0,
      ),
    );

    expect(touched.looseThreadAtRest).toBe(true);
  });

  test("輪を開いて閉じ直して糸を余らせたときは、本番と同じに揺らすこと", () => {
    const reopened = operatePearlLoopExample(start, trace([0, 1]));

    const closed = operatePearlLoopExample(reopened, trace([0, 1]));

    expect(judgePearlLoopExample(closed, "loop").ruleReason).toBe(
      "糸が残っている",
    );
    expect(closed.looseThreadAtRest).toBe(false);
  });

  test("余った糸を消すと、本番と同じにクリアになること", () => {
    const cleared = operatePearlLoopExample(start, (session) =>
      tapPearlLoopSessionEdge(session, leftoverEdge, 0),
    );

    expect(cleared.session.status).toBe("cleared");
  });
});
