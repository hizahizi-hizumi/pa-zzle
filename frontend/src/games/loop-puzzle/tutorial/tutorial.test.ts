import {
  createEmptyLoopPuzzleEdgeStates,
  type LoopPuzzleEdgeStates,
} from "@/games/loop-puzzle/puzzle/edge-state";
import {
  inspectLoopPuzzleBoard,
  isLoopPuzzleSolved,
} from "@/games/loop-puzzle/puzzle/rules";
import {
  type LoopPuzzleTutorialReadingKind,
  readLoopPuzzleTutorialBoard,
} from "@/games/loop-puzzle/tutorial/reading";
import {
  _private,
  describeLoopPuzzleTutorialStep,
  findLoopPuzzleTutorialHint,
  findLoopPuzzleTutorialViolationFixEdge,
  getLoopPuzzleTutorialProgressRatio,
  type LoopPuzzleTutorialAction,
  loopPuzzleTutorial,
  loopPuzzleTutorialBoard,
} from "@/games/loop-puzzle/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
} from "@/games/tutorial";

const { solution, readingKinds } = _private;
const { steps } = loopPuzzleTutorial;

function press(edge: number): LoopPuzzleTutorialAction {
  return { type: "cycle", edge, direction: "forward" };
}

function trace(...dots: readonly number[]): LoopPuzzleTutorialAction[] {
  const [start = 0, ...rest] = dots;
  return [
    { type: "begin-stroke", dot: start },
    ...rest.map((dot) => ({ type: "move-stroke", dot }) as const),
    { type: "end-stroke" },
  ];
}

const started = finishTutorialIntro(startTutorial(loopPuzzleTutorial));

function performAll(
  actions: readonly LoopPuzzleTutorialAction[],
  progress = started,
) {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(loopPuzzleTutorial, current, action),
    progress,
  );
}

function drawLines(
  edgeStates: LoopPuzzleEdgeStates,
  edges: readonly number[],
): LoopPuzzleEdgeStates {
  return edges.reduce(
    (current, edge) => current.with(edge, "line"),
    edgeStates,
  );
}

const empty = createEmptyLoopPuzzleEdgeStates(loopPuzzleTutorialBoard);

/** 手順 `stepIndex` を始めるときの盤面。 */
function getStepStart(stepIndex: number): LoopPuzzleEdgeStates {
  return drawLines(
    empty,
    steps.slice(0, stepIndex).flatMap(({ targets }) => targets),
  );
}

function readFrom(
  edgeStates: LoopPuzzleEdgeStates,
  kinds: readonly LoopPuzzleTutorialReadingKind[],
): LoopPuzzleEdgeStates {
  return readLoopPuzzleTutorialBoard(loopPuzzleTutorialBoard, edgeStates, kinds)
    .edgeStates;
}

const stepActions = [
  trace(9, 14, 19),
  trace(7, 2, 3, 8),
  [...trace(7, 6), ...trace(8, 9)],
  trace(5, 0, 1),
] as const;
const [atClueStep, atPathStep, atCornerStep, handedOver] = stepActions.map(
  (_, index) => performAll(stepActions.slice(0, index + 1).flat()),
);
/** 左下の3のまわりを残して、輪の残りを引いた所。 */
const beforeLastClue = performAll(
  [...trace(1, 6), ...trace(5, 10), ...trace(19, 24, 23, 18, 17, 12, 11)],
  handedOver,
);

function getMessage(progress: typeof started) {
  return getTutorialMessage(loopPuzzleTutorial, progress, {
    entry: "home",
    violationSettled: true,
  });
}

describe("盤面と手順", () => {
  test("ゴールの盤面が、本番の判定でクリアになること", () => {
    const { session } = loopPuzzleTutorial.goal();

    const solved = isLoopPuzzleSolved(
      loopPuzzleTutorialBoard,
      session.puzzleState,
    );

    expect(solved).toBe(true);
  });

  test("何も引いていない盤面から、必ずそうなる読みだけでゴールに着き、ほかの完成形が無いこと", () => {
    const reached = readFrom(empty, readingKinds);

    expect(reached.map((state) => state === "line")).toEqual(
      solution.map((state) => state === "line"),
    );
  });

  test("どの手順の線も、ゴールの盤面の線であること", () => {
    const states = steps.flatMap(({ targets }) =>
      targets.map((edge) => solution[edge]),
    );

    expect(new Set(states)).toEqual(new Set(["line"]));
  });

  test.each([
    ["数字", 1, [], ["clue"]],
    ["つながり", 2, ["clue"], ["clue", "path"]],
    ["角の3", 3, ["clue", "path", "loop"], readingKinds],
  ] as const)(
    "%s の手順の線は、その手順で伝える読みを足して初めて決まること",
    (_, stepIndex, knownKinds, taughtKinds) => {
      const { targets = [] } = steps[stepIndex] ?? {};
      const start = getStepStart(stepIndex);

      const known = readFrom(start, knownKinds);
      const taught = readFrom(start, taughtKinds);

      expect(targets.map((edge) => known[edge])).toEqual(
        targets.map(() => null),
      );
      expect(targets.map((edge) => taught[edge])).toEqual(
        targets.map(() => "line"),
      );
    },
  );

  test.each([1, 2, 3])(
    "手順 %i では、引く線より多い辺から選ばせること",
    (stepIndex) => {
      const { targets = [], candidateEdges = [] } = steps[stepIndex] ?? {};

      const others = candidateEdges.filter((edge) => !targets.includes(edge));

      expect(candidateEdges).toEqual(expect.arrayContaining([...targets]));
      expect(others.length).toBeGreaterThan(0);
    },
  );

  test("手順の線を引く途中で、数字より多い所も枝分かれもできないこと", () => {
    const targets = steps.flatMap((step) => step.targets);

    const violations = targets.map((_, count) => {
      const { clueStates, branchingDots } = inspectLoopPuzzleBoard(
        loopPuzzleTutorialBoard,
        drawLines(empty, targets.slice(0, count + 1)),
      );
      return clueStates.includes("over") || branchingDots.length > 0;
    });

    expect(violations).not.toContain(true);
  });

  test("手を離した後は、伝えた読みだけで解き切れること", () => {
    const reached = readFrom(getStepStart(steps.length), readingKinds);

    expect(isLoopPuzzleSolved(loopPuzzleTutorialBoard, reached)).toBe(true);
  });

  test.each(readingKinds)(
    "手を離した後も、%s の読みが無いと解き切れないこと",
    (missing) => {
      const reached = readFrom(
        getStepStart(steps.length),
        readingKinds.filter((kind) => kind !== missing),
      );

      expect(isLoopPuzzleSolved(loopPuzzleTutorialBoard, reached)).toBe(false);
    },
  );
});

describe("手順の進み方", () => {
  test("手順の線をなぞり終えるごとに次へ進み、終えると残りを自由に引けること", () => {
    const stepIndexes = [atClueStep, atPathStep, atCornerStep, handedOver].map(
      (progress) => progress?.stepIndex,
    );

    expect(stepIndexes).toEqual([1, 2, 3, 4]);
    expect(handedOver?.earnedRuleIds).toEqual(["clue", "path"]);
    expect(handedOver?.phase).toBe("playing");
  });

  test("印の無い辺は、押してもなぞっても変えないこと", () => {
    const progress = performAll([press(0), ...trace(9, 8)]);

    expect(progress.boardState.session.puzzleState).toEqual(empty);
    expect(progress.violated).toBe(false);
  });

  test.each([
    ["数字", atClueStep, 6],
    ["つながり", atPathStep, 27],
  ])(
    "%s の手順で0のまわりに引くと、当たった数字を言い、×に変えると手順を続けられること",
    (_, progress, edge) => {
      const mistaken = performAll([press(edge)], progress);
      const fixed = performAll([press(edge)], mistaken);

      expect(getMessage(mistaken).headline).toBe(
        "0のまわりの線が1本になっています",
      );
      expect(fixed.violated).toBe(false);
      expect(fixed.stepIndex).toBe(progress?.stepIndex);
    },
  );

  test.each([4, 21])(
    "角の手順で、まだ決まらない辺 %i を選ぶと、盤面を変えずに、何をするかを言うこと",
    (edge) => {
      const progress = performAll([press(edge)], atCornerStep);
      const { step } = getTutorialSituation(loopPuzzleTutorial, progress);

      const message = step
        ? describeLoopPuzzleTutorialStep(step, progress.boardState)
        : null;

      expect(message).toEqual(step?.offStepMessage);
      expect(progress.boardState.session.puzzleState).toEqual(
        atCornerStep?.boardState.session.puzzleState,
      );
    },
  );
});

describe("手を離した後", () => {
  test("残りをなぞって輪を閉じると、解き終えること", () => {
    const progress = performAll(trace(10, 15, 16, 11), beforeLastClue);
    const ratio = getLoopPuzzleTutorialProgressRatio(progress.boardState);

    expect(progress.phase).toBe("solved");
    expect(ratio).toBe(1);
  });

  test.each([
    ["数字より多い", handedOver, 28, "0のまわりの線が1本になっています"],
    ["枝分かれ", handedOver, 1, "線が枝分かれしています"],
    [
      "早く閉じた輪",
      beforeLastClue,
      8,
      "線の足りない数字が残ったまま輪が閉じています",
    ],
  ])(
    "%s ができたら、何に当たったかを言い、直す線を示すこと",
    (_, progress, edge, headline) => {
      const mistaken = performAll([press(edge)], progress);

      const fixEdge = findLoopPuzzleTutorialViolationFixEdge(
        getTutorialSituation(loopPuzzleTutorial, mistaken),
        mistaken.boardState,
      );

      expect(getMessage(mistaken).headline).toBe(headline);
      expect(fixEdge).toBe(edge);
    },
  );
});

describe("findLoopPuzzleTutorialHint", () => {
  test("ヒントの所に引き続けると、解き終えること", () => {
    let progress = handedOver ?? started;
    for (let count = 0; count < solution.length; count += 1) {
      const hint = findLoopPuzzleTutorialHint(progress.boardState);
      progress = hint ? performAll([press(hint.edge)], progress) : progress;
    }

    expect(progress.phase).toBe("solved");
  });

  test("輪を閉じない読みが要る所では、それを言うこと", () => {
    const hint = beforeLastClue
      ? findLoopPuzzleTutorialHint(beforeLastClue.boardState)
      : null;

    expect(hint?.message.headline).toBe(
      "数字に線が足りないうちは輪を閉じずに先へ引きます",
    );
  });

  test("答えに無い線があれば、その線を消す所として示すこと", () => {
    const { boardState } = performAll([press(9), press(18)], handedOver);

    const hint = findLoopPuzzleTutorialHint(boardState);

    expect(hint).toEqual({
      edge: 18,
      message: {
        headline: "この線は答えにありません",
        detail: "この線を押して引かない印の×に変えます",
      },
    });
  });

  test("次に決まる所が×なら、線に変えるよう言うこと", () => {
    const { boardState } = performAll([press(21), press(21)], handedOver);

    const hint = findLoopPuzzleTutorialHint(boardState);

    expect(hint?.edge).toBe(21);
    expect(hint?.message.detail).toBe("この×をなぞって線に変えます");
  });
});
