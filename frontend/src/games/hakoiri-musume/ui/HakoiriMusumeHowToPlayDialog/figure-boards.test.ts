import {
  isHakoiriMusumeCleared,
  moveHakoiriMusumePiece,
} from "@/games/hakoiri-musume/puzzle/rules";
import type { HakoiriMusumeState } from "@/games/hakoiri-musume/puzzle/state";
import {
  type HakoiriMusumeStepAnswer,
  judgeHakoiriMusumeExampleStep,
  listHakoiriMusumeDirectionMarks,
} from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/example-board";
import {
  bendRuleExample,
  exitRuleExamples,
  goalRuleExamples,
  type HakoiriMusumeHowToPlayExample,
  type HakoiriMusumeMarkedExample,
  type HakoiriMusumeStepExample,
  parseFigureBoard,
  slideRuleExample,
  traceOperationExample,
  turnOperationExample,
  twoTargetsRuleExample,
  wallRuleExample,
  widthRuleExamples,
} from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/figure-boards";

const directions = ["up", "right", "down", "left"] as const;

/** 例を触って着ける盤面のすべて。完成した盤面からは、本番と同じく動かせない。 */
function listReachableStates({
  layout,
  pieces,
}: HakoiriMusumeHowToPlayExample): HakoiriMusumeState[] {
  const states: HakoiriMusumeState[] = [{ pieces }];
  const visited = new Set([pieces.map(({ cell }) => cell).join()]);
  for (const state of states) {
    if (isHakoiriMusumeCleared(layout, state)) {
      continue;
    }
    for (const pieceIndex of pieces.keys()) {
      for (const direction of directions) {
        const next = moveHakoiriMusumePiece(
          layout,
          state,
          pieceIndex,
          direction,
        );
        const key = next?.pieces.map(({ cell }) => cell).join();
        if (next && key !== undefined && !visited.has(key)) {
          visited.add(key);
          states.push(next);
        }
      }
    }
  }
  return states;
}

/** 始めの盤面と、手がかりを1マスたどるごとの盤面。 */
function listHintedStates(
  example: HakoiriMusumeHowToPlayExample,
): HakoiriMusumeState[] {
  const states: HakoiriMusumeState[] = [{ pieces: example.pieces }];
  for (const { pieceIndex, direction } of example.hints) {
    const state = states.at(-1)!;
    states.push(
      moveHakoiriMusumePiece(example.layout, state, pieceIndex, direction) ??
        state,
    );
  }
  return states;
}

describe("parseFigureBoard", () => {
  test("書き方に合わない盤面なら例外を投げること", () => {
    const act = () => parseFigureBoard("2x2;a.");

    expect(act).toThrow();
  });
});

describe("娘が箱から出るかを答える例", () => {
  const examples: [string, HakoiriMusumeStepExample][] = [
    ["娘が出口の前に着く例", goalRuleExamples[0]],
    ["ほかの駒が出口の前にある例", goalRuleExamples[1]],
    ["横の出口の例", exitRuleExamples[0]],
    ["狭い出口の例", exitRuleExamples[1]],
  ];

  test.each(examples)(
    "%sでは、どう触っても、完成した盤面でだけ出た・完成と答えること",
    (_, example) => {
      const states = listReachableStates(example);

      const answered = states.map(
        (state) => judgeHakoiriMusumeExampleStep(example, state) === "done",
      );

      expect(answered).toEqual(
        states.map((state) => isHakoiriMusumeCleared(example.layout, state)),
      );
    },
  );

  test("ほかの駒が出口の前にある例では、どう触っても出られるようにならないこと", () => {
    const answers = listReachableStates(goalRuleExamples[1]).map((state) =>
      judgeHakoiriMusumeExampleStep(goalRuleExamples[1], state),
    );

    expect(new Set(answers)).toEqual(new Set(["disallowed"]));
  });

  test.each(
    exitRuleExamples.map((example) => [example.step.direction, example]),
  )(
    "起きることだけを言う例（%s）では、どう触っても出口がふさがらないこと",
    (_, example) => {
      const answers = listReachableStates(
        example as HakoiriMusumeStepExample,
      ).map((state) =>
        judgeHakoiriMusumeExampleStep(
          example as HakoiriMusumeStepExample,
          state,
        ),
      );

      expect(answers).not.toContain("disallowed");
    },
  );
});

describe("例の最初の答えと、手がかりをたどった後の答え", () => {
  const examples: [
    string,
    HakoiriMusumeStepExample,
    HakoiriMusumeStepAnswer,
    HakoiriMusumeStepAnswer,
  ][] = [
    ["大きな駒を動かせる例", widthRuleExamples[0], "allowed", "done"],
    [
      "大きな駒を動かせない例",
      widthRuleExamples[1],
      "disallowed",
      "disallowed",
    ],
    ["娘が出口の前に着く例", goalRuleExamples[0], "allowed", "done"],
    ["横の出口の例", exitRuleExamples[0], "allowed", "done"],
    ["狭い出口の例", exitRuleExamples[1], "allowed", "done"],
  ];

  test.each(examples)(
    "%sを、本番の規則のとおりに答えること",
    (_, example, first, last) => {
      const answers = [
        { pieces: example.pieces },
        listHintedStates(example).at(-1)!,
      ].map((state) => judgeHakoiriMusumeExampleStep(example, state));

      expect(answers).toEqual([first, last]);
    },
  );
});

describe("駒の周りに札を付ける例", () => {
  const examples: [
    string,
    HakoiriMusumeMarkedExample,
    readonly Record<string, boolean>[],
  ][] = [
    [
      "壁の例",
      wallRuleExample,
      [
        { right: false, down: true, left: false },
        { up: true, right: true, left: true },
      ],
    ],
    [
      "L字のへこみの例",
      bendRuleExample,
      [
        { right: true, down: false },
        { down: true, left: true },
        { up: true, down: false, left: false },
      ],
    ],
  ];

  test.each(examples)(
    "%sに、手がかりを1マスたどるごとに、動かせる向きと動かせない向きを付けること",
    (_, example, expected) => {
      const marks = listHintedStates(example).map((state) =>
        Object.fromEntries(
          listHakoiriMusumeDirectionMarks(
            example.layout,
            state,
            example.markedPieceIndex,
          ).map(({ direction, allowed }) => [direction, allowed]),
        ),
      );

      expect(marks).toEqual(expected);
    },
  );
});

describe("手がかりで誘う手", () => {
  const examples: [string, HakoiriMusumeHowToPlayExample][] = [
    ["空いたマスへ動かす例", slideRuleExample],
    ["大きな駒を動かせる例", widthRuleExamples[0]],
    ["娘が出口の前に着く例", goalRuleExamples[0]],
    ["横の出口の例", exitRuleExamples[0]],
    ["狭い出口の例", exitRuleExamples[1]],
    ["娘が2人の例", twoTargetsRuleExample],
    ["L字のへこみへ動かす例", bendRuleExample],
    ["壁の例", wallRuleExample],
    ["まっすぐなぞる例", traceOperationExample],
    ["角を曲がる例", turnOperationExample],
  ];

  test.each(examples)("%sでは、どの手も本番の規則で通ること", (_, example) => {
    let state: HakoiriMusumeState | null = example;
    for (const { pieceIndex, direction } of example.hints) {
      state =
        state &&
        moveHakoiriMusumePiece(example.layout, state, pieceIndex, direction);
    }

    expect(state).not.toBeNull();
    expect(example.hints.length).toBeGreaterThan(0);
  });
});
