import {
  hasMatchstickAt,
  listMatchstickSticks,
  type MatchstickDigitSlot,
  type MatchstickPlace,
  matchstickDigitSlots,
  matchstickOperatorSlots,
} from "@/games/matchstick/puzzle/board";
import {
  isMatchstickSolved,
  readMatchstickEquation,
} from "@/games/matchstick/puzzle/equation";
import {
  liftMatchstick,
  listMatchstickDestinations,
  moveMatchstick,
} from "@/games/matchstick/puzzle/moves";
import {
  findMatchstickTutorialHint,
  getMatchstickFreePlayMessage,
  type MatchstickTutorialAction,
  type MatchstickTutorialBoardState,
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
const [firstStep] = matchstickTutorial.steps;
const lifted = performTutorialAction(matchstickTutorial, started, {
  kind: "lift",
  stick: firstStep!.stick,
});
const handedOver = performTutorialAction(matchstickTutorial, lifted, {
  kind: "move",
  stick: firstStep!.stick,
  destination: firstStep!.destination,
});

function digitPlace(
  cellIndex: number,
  slot: MatchstickDigitSlot,
): MatchstickPlace {
  return { cellIndex, slot: matchstickDigitSlots.indexOf(slot) };
}

function readHeldEquation({
  board,
  liftedStick,
}: MatchstickTutorialBoardState): string | null {
  return readMatchstickEquation(
    liftedStick === null ? board : liftMatchstick(board, liftedStick),
  );
}

function followHints(from: typeof started): typeof started {
  let progress = from;
  for (let count = 0; count < 10 && progress.phase === "playing"; count += 1) {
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
  return progress;
}

describe("matchstickTutorial", () => {
  test("始めの盤面は間違った式で、ゴールの盤面は正しい式であること", () => {
    const startSolved = isMatchstickSolved(matchstickTutorial.start().board);
    const goalSolved = isMatchstickSolved(matchstickTutorial.goal().board);

    expect(startSolved).toBe(false);
    expect(goalSolved).toBe(true);
  });

  test("示した棒を持って置くと、残りの1本を任せること", () => {
    const { step } = getTutorialSituation(matchstickTutorial, handedOver);

    expect(step).toBeNull();
    expect(handedOver).toMatchObject({
      phase: "playing",
      earnedRuleIds: ["digit"],
      boardState: { liftedStick: null },
    });
  });

  test("手順の棒を持ったときも置いたときも、別の数字に読め、正しい式に見えないこと", () => {
    const heldEquation = readHeldEquation(lifted.boardState);
    const placedEquation = readHeldEquation(handedOver.boardState);

    expect(heldEquation).toBe("5+0=1");
    expect(placedEquation).toBe("9+0=1");
  });

  test("手順の棒を置いた所は、ゴールの盤面でも棒のある所であること", () => {
    const placed = hasMatchstickAt(
      matchstickTutorial.goal().board,
      firstStep!.destination,
    );

    expect(placed).toBe(true);
  });

  test("残りの1本で正しい式になるのは、「＋」の棒を「0」へ動かしたときだけであること", () => {
    const { board } = handedOver.boardState;
    const moves = listMatchstickSticks(board).flatMap((stick) =>
      listMatchstickDestinations(board, stick).map((destination) => ({
        stick,
        destination,
        moved: moveMatchstick(
          matchstickTutorialPuzzle,
          board,
          stick,
          destination,
        ),
      })),
    );
    const solvingMoves = moves
      .filter(({ moved }) => isMatchstickSolved(moved))
      .map(({ stick, destination }) => [stick.cellIndex, destination]);

    expect(moves.length).toBeGreaterThan(1);
    expect(solvingMoves).toEqual([[1, digitPlace(2, "middle")]]);
  });

  test("棒を持った後に放すと、もう一度その棒を持つ所へ戻ること", () => {
    const released = performTutorialAction(matchstickTutorial, lifted, {
      kind: "release",
    });

    expect(released).toMatchObject({
      stepIndex: 0,
      boardState: { liftedStick: null },
    });
  });

  const ignoredActions = [
    [
      "示していない棒を持つ",
      started,
      { kind: "lift", stick: digitPlace(2, "top") },
    ],
    [
      "「9」にならない場所に置く",
      lifted,
      {
        kind: "move",
        stick: firstStep!.stick,
        destination: digitPlace(2, "middle"),
      },
    ],
    [
      "持っていない棒を置く",
      lifted,
      {
        kind: "move",
        stick: digitPlace(0, "top"),
        destination: firstStep!.destination,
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

describe("残りの1本を、正しい式にならない場所へ動かした場合", () => {
  const plusStick: MatchstickPlace = {
    cellIndex: 1,
    slot: matchstickOperatorSlots.indexOf("vertical"),
  };

  function misplace(
    stick: MatchstickPlace,
    destination: MatchstickPlace,
  ): typeof started {
    return performTutorialAction(matchstickTutorial, handedOver, {
      kind: "move",
      stick,
      destination,
    });
  }

  // 「1」の空いた所へ置くと、数字に読めない。
  const unreadable = misplace(plusStick, digitPlace(4, "bottom"));
  const wrong = misplace(digitPlace(2, "lower-left"), digitPlace(2, "middle"));

  test.each([
    ["計算の合わない式", wrong, "9＋9＝1は正しい式ではありません"],
    ["読めない形", unreadable, "数字や記号にならない所があります"],
  ])("%sになると、どこが違うかを伝えること", (_, { boardState }, expected) => {
    const { headline } = getMatchstickFreePlayMessage(boardState);

    expect(headline).toBe(expected);
  });

  test("動かしていない棒を押すと、盤面を変えずに、もとの場所に戻すことを伝えること", () => {
    const refused = performTutorialAction(matchstickTutorial, wrong, {
      kind: "lift",
      stick: digitPlace(0, "top"),
    });
    const { headline } = getTutorialMessage(matchstickTutorial, refused, {
      entry: "home",
      violationSettled: true,
    });

    expect(refused.boardState).toBe(wrong.boardState);
    expect(headline).toBe(
      "ほかの棒を動かすには\n動かした棒をもとの場所に戻します",
    );
  });

  test("ヒントは、手順で動かした棒ではなく、外した棒を示すこと", () => {
    const { target } = findMatchstickTutorialHint(wrong.boardState)!;

    expect(target).toEqual(digitPlace(2, "middle"));
  });

  test("どこへ動かした後からでも、ヒントに従い続けると解き終えること", () => {
    const { board } = handedOver.boardState;
    const unfinished = listMatchstickSticks(board)
      .flatMap((stick) =>
        listMatchstickDestinations(board, stick).map((destination) =>
          misplace(stick, destination),
        ),
      )
      .filter(
        (progress) =>
          followHints(progress).phase !== "solved" &&
          progress.phase !== "solved",
      );

    expect(unfinished).toEqual([]);
  });
});

describe("findMatchstickTutorialHint", () => {
  test("手順の後に、示すとおりに棒を持って置くと、正しい式になって解き終えること", () => {
    const solved = followHints(handedOver);

    expect(solved.phase).toBe("solved");
    expect(readMatchstickEquation(solved.boardState.board)).toBe("9-8=1");
  });
});
