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
  findLoopPuzzleTutorialStepHint,
  findLoopPuzzleTutorialViolationFixEdge,
  getLoopPuzzleTutorialProgressRatio,
  type LoopPuzzleTutorialAction,
  listLoopPuzzleTutorialSelectableEdges,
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
  return { type: "press-edge", edge, button: "primary" };
}

function mark(edge: number): LoopPuzzleTutorialAction {
  return { type: "press-edge", edge, button: "secondary" };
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

const stepTargets = steps.map(({ choices }) =>
  choices.flatMap(({ targets }) => targets),
);

/** 手順 `stepIndex` を始めるときの盤面。 */
function getStepStart(stepIndex: number): LoopPuzzleEdgeStates {
  return drawLines(empty, stepTargets.slice(0, stepIndex).flat());
}

function readFrom(
  edgeStates: LoopPuzzleEdgeStates,
  kinds: readonly LoopPuzzleTutorialReadingKind[],
): LoopPuzzleEdgeStates {
  return readLoopPuzzleTutorialBoard(loopPuzzleTutorialBoard, edgeStates, kinds)
    .edgeStates;
}

const stepActions = [
  trace(2, 3, 4),
  [...trace(7, 12), ...trace(8, 13)],
  [...trace(7, 6), ...trace(12, 11)],
  trace(11, 10),
  [...trace(16, 21), ...trace(21, 22)],
] as const;
const [atClueStep, atPathStep, atLoopStep, atLastStep, handedOver] =
  stepActions.map((_, index) =>
    performAll(stepActions.slice(0, index + 1).flat()),
  );
/** 左上の3のまわりを残して、輪の残りを引いた所。 */
const beforeLastClue = performAll(
  [
    ...trace(2, 1),
    ...trace(4, 9, 8),
    ...trace(13, 14, 19, 18, 23, 22),
    ...trace(10, 15, 16),
  ],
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
    const states = stepTargets.flat().map((edge) => solution[edge]);

    expect(new Set(states)).toEqual(new Set(["line"]));
  });

  test.each([
    ["数字", 1, [], ["clue"]],
    ["つながり", 2, ["clue"], ["clue", "path"]],
    ["1つの輪", 3, ["clue", "path", "dead-end"], ["clue", "path", "loop"]],
    ["行き止まり", 4, ["clue", "path", "loop"], readingKinds],
  ] as const)(
    "%s の手順の線は、その手順で伝える読みを足して初めて決まること",
    (_, stepIndex, knownKinds, taughtKinds) => {
      const targets = stepTargets[stepIndex] ?? [];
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

  test.each([1, 2, 3, 4])(
    "手順 %i では、引く線より多い辺から選ばせること",
    (stepIndex) => {
      const choices = steps[stepIndex]?.choices ?? [];

      const otherCounts = choices.map(
        ({ targets, candidateEdges }) =>
          candidateEdges.filter((edge) => !targets.includes(edge)).length,
      );

      expect(Math.min(...otherCounts)).toBeGreaterThan(0);
      for (const { targets, candidateEdges } of choices) {
        expect(candidateEdges).toEqual(expect.arrayContaining([...targets]));
      }
    },
  );

  test("手順の線を引く途中で、数字より多い所も枝分かれもできないこと", () => {
    const targets = stepTargets.flat();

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
    const stepIndexes = [
      atClueStep,
      atPathStep,
      atLoopStep,
      atLastStep,
      handedOver,
    ].map((progress) => progress?.stepIndex);

    expect(stepIndexes).toEqual([1, 2, 3, 4, 5]);
    expect(handedOver?.earnedRuleIds).toEqual(["clue", "path", "loop"]);
    expect(handedOver?.phase).toBe("playing");
  });

  test("印の無い辺は、押してもなぞっても変えないこと", () => {
    const progress = performAll([press(0), ...trace(4, 9)]);

    expect(progress.boardState.session.puzzleState).toEqual(empty);
    expect(progress.violated).toBe(false);
  });

  test.each([
    ["左上から回り込む", [6, 7, 2, 3], [2]],
    ["印の線を通り過ぎて下へ抜ける", [2, 3, 4, 9, 14], [2, 3]],
    ["印の無い所から入って右へ抜ける", [8, 7, 2, 3], [2]],
  ])(
    "%s なぞりでは、印の無い辺を変えず、指の通った印の辺だけに線を引くこと",
    (_, dots, drawnEdges) => {
      const progress = performAll(trace(...dots));

      expect(progress.boardState.session.puzzleState).toEqual(
        drawLines(empty, drawnEdges),
      );
    },
  );

  test("印の無い辺を通ったなぞりを戻ると、戻った先の線を引く前に戻すこと", () => {
    const progress = performAll(trace(3, 2, 7, 2, 3));

    expect(progress.boardState.session.puzzleState).toEqual(empty);
  });

  test.each([
    ["数字", "0", atClueStep, 10],
    ["数字", "1", atClueStep, 6],
    ["つながり", "0", atPathStep, 32],
    ["1つの輪", "1", atLoopStep, 31],
    ["行き止まり", "1", atLastStep, 13],
  ])(
    "%s の手順で、線の足りている%sのまわりに引くと、その数字を言い、もう一度押して消すと手順を続けられること",
    (_, clue, progress, edge) => {
      const mistaken = performAll([press(edge)], progress);
      const fixed = performAll([press(edge)], mistaken);

      expect(getMessage(mistaken).headline).toBe(
        `${clue}のまわりの線が数字より多くなっています`,
      );
      expect(fixed.violated).toBe(false);
      expect(fixed.stepIndex).toBe(progress?.stepIndex);
    },
  );

  test("1つの輪の手順で小さな輪を作ると、それを言い、作った線を直す線として示すこと", () => {
    const progress = performAll([press(26)], atLoopStep);

    const fixEdge = findLoopPuzzleTutorialViolationFixEdge(
      getTutorialSituation(loopPuzzleTutorial, progress),
      progress.boardState,
    );

    expect(getMessage(progress).headline).toBe(
      "線の足りない数字が残ったまま輪ができています",
    );
    expect(fixEdge).toBe(26);
  });

  test("最後の手順で、行き止まりになる辺を選ぶと、盤面を変えずにわけを言うこと", () => {
    const progress = performAll([press(37)], atLastStep);

    const { step } = getTutorialSituation(loopPuzzleTutorial, progress);
    const message = step
      ? describeLoopPuzzleTutorialStep(step, progress.boardState)
      : null;

    expect(message?.headline).toBe(
      "2の右に線を引いても上が0と1に囲まれて行き止まりになります",
    );
    expect(progress.boardState.session.puzzleState).toEqual(
      atLastStep?.boardState.session.puzzleState,
    );
  });

  test.each([
    ["何も引いていないうちに", [], [36, 17, 13]],
    ["1本引いた後に", [36], [17, 13]],
  ])(
    "最後の手順で、%s行き止まりになる辺を選ぶと、わけを言う間はその辺を選ばせる所から除くこと",
    (_, drawnEdges, expected) => {
      const progress = performAll([...drawnEdges, 37].map(press), atLastStep);
      const { step } = getTutorialSituation(loopPuzzleTutorial, progress);

      const selectableEdges = step
        ? listLoopPuzzleTutorialSelectableEdges(step, progress.boardState)
        : [];

      expect(selectableEdges).toEqual(expected);
    },
  );

  test.each([
    ["1のまわり", [13]],
    ["1のまわりと2の左", [13, 36]],
  ])(
    "最後の手順で、%s に引いた違反が残っていても、行き止まりになる辺には引かないこと",
    (_, edges) => {
      const mistaken = performAll(edges.map(press), atLastStep);

      const progress = performAll([press(37)], mistaken);

      expect(progress.boardState.session.puzzleState).toBe(
        mistaken.boardState.session.puzzleState,
      );
      expect(getMessage(progress).headline).toBe(
        "1のまわりの線が数字より多くなっています",
      );
    },
  );

  test("引く所を×にすると、選ばせる所に残し、×の消し方を言うこと", () => {
    const progress = performAll([mark(27)], atClueStep);
    const { step } = getTutorialSituation(loopPuzzleTutorial, progress);

    const selectableEdges = step
      ? listLoopPuzzleTutorialSelectableEdges(step, progress.boardState)
      : [];
    const message = step
      ? describeLoopPuzzleTutorialStep(step, progress.boardState)
      : null;

    expect(selectableEdges).toContain(27);
    expect(message?.detail).toBe(
      "線を引く所の×を点から点へなぞって線に変えます",
    );
  });

  test("つながりの手順で片方の端を引くと、選ばせる所をもう片方の端だけにすること", () => {
    const progress = performAll([press(5)], atPathStep);
    const { step } = getTutorialSituation(loopPuzzleTutorial, progress);

    const selectableEdges = step
      ? listLoopPuzzleTutorialSelectableEdges(step, progress.boardState)
      : [];

    expect(selectableEdges).toEqual([9, 10, 32]);
  });
});

describe("手を離した後", () => {
  test("残りをなぞって輪を閉じると、解き終えること", () => {
    const progress = performAll(trace(1, 0, 5, 6), beforeLastClue);
    const ratio = getLoopPuzzleTutorialProgressRatio(progress.boardState);

    expect(progress.phase).toBe("solved");
    expect(ratio).toBe(1);
  });

  test.each([
    ["数字より多い", handedOver, 33, "0のまわりの線が数字より多くなっています"],
    ["枝分かれ", handedOver, 16, "線が枝分かれしています"],
    [
      "早く閉じた輪",
      beforeLastClue,
      21,
      "線の足りない数字が残ったまま輪ができています",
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

describe("数字の線がそろったまま、小さな輪を閉じた場合", () => {
  const progress = performAll(
    [
      ...trace(4, 9, 8),
      ...trace(13, 14, 19, 18, 23, 22),
      ...trace(6, 1, 0, 5, 10),
    ],
    handedOver,
  );

  test("0 のまわりに×が無くても、数字が足りないとは言わず、輪が1つでないと言うこと", () => {
    const { headline } = getMessage(progress);

    expect(headline).toBe("線が1つの輪になっていません");
  });
});

describe("findLoopPuzzleTutorialStepHint", () => {
  describe("最後の手順で、行き止まりになる辺を選んだ場合", () => {
    const { boardState } = performAll([press(37)], atLastStep);
    const step = steps[4];

    test("わけを残したまま、引く所を1つ示すこと", () => {
      const hint = step && findLoopPuzzleTutorialStepHint(step, boardState);

      expect(hint).toEqual({
        edge: 36,
        message: {
          headline: "2の右に線を引いても上が0と1に囲まれて行き止まりになります",
          detail: "ここに線を引きます",
        },
      });
    });
  });

  test.each([
    ["空白", [], "ここに線を引きます"],
    ["×", [mark(27)], "この×の所を点から点へなぞって線に変えます"],
  ])(
    "引く所が%sなら、その1つを示し、線の引き方を言うこと",
    (_, actions, expected) => {
      const { boardState } = performAll(actions, atClueStep);
      const step = steps[1];

      const hint = step && findLoopPuzzleTutorialStepHint(step, boardState);

      expect(hint?.edge).toBe(27);
      expect(hint?.message.detail).toBe(expected);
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
      "線の足りない数字があるうちは輪を作らずに先へ引きます",
    );
  });

  test("行き止まりになる所を除かないと進めない所では、それを言うこと", () => {
    const { boardState } = performAll(
      [...trace(2, 1), ...trace(4, 9, 8), ...trace(13, 14, 19, 18, 23, 22)],
      handedOver,
    );
    const drawn = performAll([press(12)], {
      ...started,
      stepIndex: 5,
      boardState,
    });

    const hint = findLoopPuzzleTutorialHint(drawn.boardState);

    expect(hint?.message.headline).toBe(
      "行き止まりになる所を避けて線を引きます",
    );
  });

  test("答えに無い線があれば、その線を消す所として示すこと", () => {
    const { boardState } = performAll([press(0), press(16)], handedOver);

    const hint = findLoopPuzzleTutorialHint(boardState);

    expect(hint).toEqual({
      edge: 16,
      message: {
        headline: "この線は答えにありません",
        detail: "この線を押すと消えます",
      },
    });
  });

  test("次に決まる所が×なら、線に変えるよう言うこと", () => {
    const { boardState } = performAll([mark(11)], handedOver);

    const hint = findLoopPuzzleTutorialHint(boardState);

    expect(hint?.edge).toBe(11);
    expect(hint?.message.detail).toBe(
      "この×の所を点から点へなぞって線に変えます",
    );
  });
});
