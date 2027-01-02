import {
  listMatchstickSticks,
  matchstickDigitSlots,
} from "@/games/matchstick/puzzle/board";
import {
  isMatchstickSolved,
  readMatchstickEquation,
} from "@/games/matchstick/puzzle/equation";
import {
  listMatchstickDestinations,
  moveMatchstick,
} from "@/games/matchstick/puzzle/moves";
import {
  findMatchstickTutorialHint,
  getMatchstickFreePlayMessage,
  type MatchstickTutorialAction,
  matchstickTutorial,
  matchstickTutorialPuzzle,
} from "@/games/matchstick/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
} from "@/games/tutorial";

const started = finishTutorialIntro(startTutorial(matchstickTutorial));
const [liftStep, placeStep] = matchstickTutorial.steps;
const liftAction: MatchstickTutorialAction = {
  kind: "lift",
  stick: liftStep!.target,
};
const placeAction: MatchstickTutorialAction = {
  kind: "move",
  stick: liftStep!.target,
  destination: placeStep!.target,
};
const lifted = performTutorialAction(matchstickTutorial, started, liftAction);
const handedOver = performTutorialAction(
  matchstickTutorial,
  lifted,
  placeAction,
);

describe("matchstickTutorial", () => {
  test("始めの盤面は間違った式で、ゴールの盤面は正しい式であること", () => {
    const startSolved = isMatchstickSolved(matchstickTutorial.start().board);
    const goalSolved = isMatchstickSolved(matchstickTutorial.goal().board);

    expect(startSolved).toBe(false);
    expect(goalSolved).toBe(true);
  });

  test("示した棒を持って示した場所に置くと、手順が終わり、残りの1本を任せること", () => {
    const { step } = getTutorialSituation(matchstickTutorial, handedOver);

    expect(step).toBeNull();
    expect(handedOver).toMatchObject({
      phase: "playing",
      earnedRuleIds: ["digit", "symbol"],
      boardState: { liftedStick: null },
    });
  });

  test("示すとおりに動かすと、始めに数字が、次に記号が変わり、まだ正しい式にならないこと", () => {
    const equation = readMatchstickEquation(handedOver.boardState.board);
    const solved = isMatchstickSolved(handedOver.boardState.board);

    expect(equation).toBe("6=4=2");
    expect(solved).toBe(false);
  });

  test("残りの1本で正しい式になるのは、2つ目の「＝」の棒を動かしたときだけであること", () => {
    const { board } = handedOver.boardState;
    const solvingMoves = listMatchstickSticks(board).flatMap((stick) =>
      listMatchstickDestinations(board, stick)
        .filter((destination) =>
          isMatchstickSolved(
            moveMatchstick(matchstickTutorialPuzzle, board, stick, destination),
          ),
        )
        .map((destination) => [stick.cellIndex, destination.cellIndex]),
    );

    expect(solvingMoves).toEqual([
      [3, 3],
      [3, 3],
    ]);
  });

  const ignoredActions = [
    [
      "示していない棒を持つ",
      started,
      {
        kind: "lift",
        stick: listMatchstickSticks(started.boardState.board)[0]!,
      },
    ],
    ["示した場所へ運ぶ途中で棒を放す", lifted, { kind: "release" }],
    [
      "示していない場所に置く",
      lifted,
      {
        kind: "move",
        stick: liftStep!.target,
        destination: { ...placeStep!.target, cellIndex: 3 },
      },
    ],
    [
      "持っていない棒を、示した場所に置く",
      lifted,
      {
        kind: "move",
        stick: listMatchstickSticks(lifted.boardState.board)[0]!,
        destination: placeStep!.target,
      },
    ],
  ] as const satisfies readonly (readonly [
    string,
    typeof started,
    MatchstickTutorialAction,
  ])[];

  test.each(ignoredActions)(
    "手順の間は、%s操作を受けないこと",
    (_, progress, action) => {
      const next = performTutorialAction(matchstickTutorial, progress, action);

      expect(next).toBe(progress);
    },
  );
});

describe("手を離した後に、残りの1本を違う場所へ動かした場合", () => {
  const unmovedStick = listMatchstickSticks(handedOver.boardState.board)[0]!;
  const misplaced = performTutorialAction(matchstickTutorial, handedOver, {
    kind: "move",
    stick: { cellIndex: 4, slot: matchstickDigitSlots.indexOf("top") },
    destination: {
      cellIndex: 4,
      slot: matchstickDigitSlots.indexOf("upper-left"),
    },
  });

  test("残りの本数ではなく、置き直すことを伝えること", () => {
    const { headline } = getMatchstickFreePlayMessage(misplaced.boardState);

    expect(headline).toBe("動かした棒を\nほかの場所に置き直します");
  });

  test("動かしていない棒を押すと、盤面を変えずに、持てるのは動かした棒だけだと伝えること", () => {
    const refused = performTutorialAction(matchstickTutorial, misplaced, {
      kind: "lift",
      stick: unmovedStick,
    });
    const { headline } = getTutorialMessage(matchstickTutorial, refused, {
      entry: "home",
      violationSettled: true,
    });

    expect(refused.boardState).toBe(misplaced.boardState);
    expect(headline).toBe("あと0本のときは\n動かした棒だけ持てます");
  });

  test("ヒントに従い続けると、正しい式になって解き終えること", () => {
    let progress = misplaced;
    for (let count = 0; count < 6 && progress.phase === "playing"; count += 1) {
      const { liftedStick } = progress.boardState;
      const { target } = findMatchstickTutorialHint(progress.boardState)!;
      progress = performTutorialAction(
        matchstickTutorial,
        progress,
        liftedStick === null
          ? { kind: "lift", stick: target }
          : { kind: "move", stick: liftedStick, destination: target },
      );
    }

    expect(progress.phase).toBe("solved");
  });
});

describe("findMatchstickTutorialHint", () => {
  test("手順の後に、示すとおりに棒を持って置くと、正しい式になって解き終えること", () => {
    const stick = findMatchstickTutorialHint(handedOver.boardState)!.target;
    const holding = performTutorialAction(matchstickTutorial, handedOver, {
      kind: "lift",
      stick,
    });
    const destination = findMatchstickTutorialHint(holding.boardState)!.target;
    const solved = performTutorialAction(matchstickTutorial, holding, {
      kind: "move",
      stick,
      destination,
    });

    expect(solved.phase).toBe("solved");
    expect(readMatchstickEquation(solved.boardState.board)).toBe("6=4+2");
  });
});
