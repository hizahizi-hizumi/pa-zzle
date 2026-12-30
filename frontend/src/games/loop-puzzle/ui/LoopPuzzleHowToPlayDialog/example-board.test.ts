import type { LoopPuzzleEdgeStates } from "@/games/loop-puzzle/puzzle/edge-state";
import { inspectLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/rules";
import { pressLoopPuzzleEdge } from "@/games/loop-puzzle/puzzle/transitions";
import {
  beginLoopPuzzleSessionStroke,
  createLoopPuzzleSessionFromEdgeStates,
  endLoopPuzzleSessionStroke,
  type LoopPuzzleSession,
  moveLoopPuzzleSessionStroke,
} from "@/games/loop-puzzle/session/session";
import {
  findLoopPuzzleExampleHintEdge,
  findLoopPuzzleTraceHintDot,
  findLoopPuzzleTraceReturnHintDot,
  hasLoopPuzzleDelayedMarkAppeared,
  judgeLoopPuzzleExample,
  listLoopPuzzleTraceStartDots,
} from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/example-board";
import {
  clueExamples,
  crossExample,
  type LoopPuzzleHowToPlayExample,
  loopExamples,
  pathExamples,
  traceDots,
  traceExample,
  traceReturnDot,
} from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";

/** 手がかりどおりに最後まで押したときに、順に通る姿。最初の姿も含める。 */
function followHints(
  example: LoopPuzzleHowToPlayExample,
): LoopPuzzleEdgeStates[] {
  const passed = [example.edgeStates];
  for (;;) {
    const current = passed.at(-1) ?? example.edgeStates;
    const edge = findLoopPuzzleExampleHintEdge(example, current);
    if (edge === null) {
      return passed;
    }
    passed.push(pressLoopPuzzleEdge(current, edge, "primary"));
  }
}

describe("ルールの例", () => {
  const cases = [
    ["数字どおりの例", "clue", clueExamples[0], ["allowed", "over"]],
    ["数字より多い例", "clue", clueExamples[1], ["over"]],
    ["ひとつながりの例", "path", pathExamples[0], ["allowed", "branching"]],
    ["行き止まりの例", "path", pathExamples[1], ["incomplete", "allowed"]],
    ["輪が1つの例", "loop", loopExamples[0], ["allowed"]],
    [
      "輪が2つの例",
      "loop",
      loopExamples[1],
      ["many-loops", "incomplete", "incomplete", "incomplete", "allowed"],
    ],
  ] as const;

  test.each(cases)(
    "%s の判定が、手がかりどおりに押すたびに変わること",
    (_, rule, example, expected) => {
      const judgements = followHints(example).map((edgeStates) => {
        const judgement = judgeLoopPuzzleExample(
          { board: example.board, edgeStates },
          rule,
        );
        return judgement.verdict === "disallowed"
          ? judgement.violation
          : judgement.verdict;
      });

      expect(judgements).toEqual(expected);
    },
  );

  test.each(cases.filter(([, rule]) => rule !== "path"))(
    "%s では、手がかりどおりに押しても枝分かれしないこと",
    (_, __, example) => {
      const branchingCounts = followHints(example).map(
        (edgeStates) =>
          inspectLoopPuzzleBoard(example.board, edgeStates).branchingDots
            .length,
      );

      expect(Math.max(...branchingCounts)).toBe(0);
    },
  );

  test("線が足りない数字は、途中と判定すること", () => {
    const { board, edgeStates } = clueExamples[0];

    const judgement = judgeLoopPuzzleExample(
      { board, edgeStates: edgeStates.with(0, null) },
      "clue",
    );

    expect(judgement).toEqual({ verdict: "incomplete" });
  });

  test("枝分かれの無い、先の切れた線は、行き止まりを添えて途中と判定すること", () => {
    const judgement = judgeLoopPuzzleExample(pathExamples[1], "path");

    expect(judgement).toEqual({ verdict: "incomplete", deadEnd: true });
  });

  describe("×の例の場合", () => {
    const [hintEdge = 0] = crossExample.hintEdges;
    const crossed = crossExample.edgeStates.with(hintEdge, "cross");

    test("手がかりの所に×を付けると、0が合った数字になること", () => {
      const clueStates = [crossExample.edgeStates, crossed].map(
        (edgeStates) =>
          inspectLoopPuzzleBoard(crossExample.board, edgeStates).clueStates[0],
      );

      expect(clueStates).toEqual(["open", "settled"]);
    });
  });

  test("手がかりから外れた姿では、手がかりを出さないこと", () => {
    const [, example] = loopExamples;

    const edge = findLoopPuzzleExampleHintEdge(
      example,
      example.edgeStates.with(0, null),
    );

    expect(edge).toBeNull();
  });
});

describe("hasLoopPuzzleDelayedMarkAppeared", () => {
  const { board, edgeStates } = clueExamples[0];
  const over = edgeStates.with(7, "line");

  test.each([
    ["数字が赤くなる", edgeStates, over, true],
    ["赤い数字が元に戻る", over, edgeStates.with(0, null), false],
    ["印が変わらない", edgeStates, edgeStates.with(1, "cross"), false],
  ])("%s ときの答えを返すこと", (_, before, after, expected) => {
    const appeared = hasLoopPuzzleDelayedMarkAppeared(
      { board, edgeStates: before },
      { board, edgeStates: after },
    );

    expect(appeared).toBe(expected);
  });
});

describe("なぞる例", () => {
  const initial = createLoopPuzzleSessionFromEdgeStates(
    { board: traceExample.board },
    traceExample.edgeStates,
    0,
  );

  function trace(dots: readonly number[]): LoopPuzzleSession {
    const [start = 0, ...rest] = dots;
    return rest.reduce(
      (session, dot) => moveLoopPuzzleSessionStroke(session, dot, 0),
      beginLoopPuzzleSessionStroke(initial, start),
    );
  }

  test.each([
    ["触る前は始めの点", initial, 0],
    ["1つなぞったら次の点", trace([0, 1]), 2],
    ["戻ったら、戻った所の次の点", trace([0, 1, 2, 1]), 2],
    ["途中で離したら、離した点", endLoopPuzzleSessionStroke(trace([0, 1])), 1],
    ["見せる道から外れたら無し", trace([0, 1, 4]), null],
    ["最後までなぞったら無し", trace(traceDots), null],
  ])("手がかりを出す点が、%s であること", (_, session, expected) => {
    const dot = findLoopPuzzleTraceHintDot(session, traceDots);

    expect(dot).toBe(expected);
  });

  test.each([
    ["終わりに着いたら、来た道の1つ手前の点", trace(traceDots), 5],
    ["戻る途中なら、さらに1つ手前の点", trace([0, 1, 2, 5, 8, 5]), 2],
    ["戻り終えたら無し", trace([0, 1, 2, 5, 8, 5, 2]), null],
    ["離したら無し", endLoopPuzzleSessionStroke(trace(traceDots)), null],
    ["見せる道から外れたら無し", trace([0, 1, 4, 5]), null],
  ])(
    "来た道を戻す手がかりを出す点が、%s であること",
    (_, session, expected) => {
      const dot = findLoopPuzzleTraceReturnHintDot(
        session,
        traceDots,
        traceReturnDot,
      );

      expect(dot).toBe(expected);
    },
  );

  test("なぞり始められる点が、始めの点と線の付いた点であること", () => {
    const { puzzleState } = trace([0, 1, 4]);

    const dots = listLoopPuzzleTraceStartDots(
      traceExample.board,
      puzzleState,
      traceDots[0],
    );

    expect(dots).toEqual([0, 1, 4]);
  });
});
