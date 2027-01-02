import {
  getTsumeReversiStone,
  hasTsumeReversiCornerStone,
} from "@/games/tsume-reversi/puzzle/board";
import { formatTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";
import {
  applyTsumeReversiMove,
  canTsumeReversiSideMove,
  findTsumeReversiMove,
  isTsumeReversiAllBlack,
  listTsumeReversiMoves,
} from "@/games/tsume-reversi/puzzle/rules";
import { getTsumeReversiSessionPhase } from "@/games/tsume-reversi/session/session";
import {
  canUndoTsumeReversiTutorial,
  findTsumeReversiTutorialHint,
  isTsumeReversiTutorialLost,
  type TsumeReversiTutorialAction,
  type TsumeReversiTutorialBoardState,
  type TsumeReversiTutorialRuleId,
  tsumeReversiTutorial,
} from "@/games/tsume-reversi/tutorial/tutorial";
import {
  findMostReadBoardCount,
  READ_BOARD_LIMIT,
} from "@/games/tsume-reversi/white-reply-cost.test-support";
import {
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  TsumeReversiTutorialRuleId,
  TsumeReversiTutorialBoardState
>;

const { steps } = tsumeReversiTutorial;

function perform(
  progress: Progress,
  action: TsumeReversiTutorialAction,
): Progress {
  return performTutorialAction(tsumeReversiTutorial, progress, action);
}

/** 黒を置き、白の番と見届ける間が終わるまで進める。 */
function playBlack(progress: Progress, cellIndex: number): Progress {
  let next = perform(progress, { type: "press", cellIndex });
  while (
    next.phase === "playing" &&
    (next.boardState.stage === "settling" ||
      getTsumeReversiSessionPhase(next.boardState.session) === "white")
  ) {
    next = perform(next, { type: "proceed" });
  }
  return next;
}

function getHeadline(progress: Progress): string {
  return getTutorialMessage(tsumeReversiTutorial, progress, {
    entry: "home",
    violationSettled: true,
  }).headline;
}

function getBoard({ boardState }: Progress) {
  return boardState.session.puzzleState;
}

function passesWhite(progress: Progress, cellIndex: number): boolean {
  const board = getBoard(progress);
  const move = findTsumeReversiMove(board, "black", cellIndex);
  return (
    move !== null &&
    !canTsumeReversiSideMove(
      applyTsumeReversiMove(board, "black", move),
      "white",
    )
  );
}

const playing = finishTutorialIntro(startTutorial(tsumeReversiTutorial));
/** 手順ごとの、その手順を始めたときの進み具合。最後は手を離したとき。 */
const stepStarts = [playing];
for (const { cellIndices } of steps) {
  stepStarts.push(
    perform(playBlack(stepStarts.at(-1)!, cellIndices[0]), { type: "advance" }),
  );
}
const [, replyStart, passStart, released] = stepStarts as [
  Progress,
  Progress,
  Progress,
  Progress,
];

describe("手を引く間", () => {
  test("正しいマスに置いていくと、手順を1つずつ進めて手を離すこと", () => {
    const stepIndices = stepStarts.map(({ stepIndex }) => stepIndex);

    expect(stepIndices).toEqual([0, 1, 2, 3]);
  });

  test("最初の手の後は白が打ち返し、次の手の後は白が休みになって、どちらも次に伝えるルールの例になること", () => {
    const lastSides = [replyStart, passStart].map(
      ({ boardState }) => boardState.session.lastPlacement?.side,
    );

    expect(lastSides).toEqual(["white", "black"]);
  });

  test("マスを選ばせる手順が、はさめるマスとはさめないマス、白が休みになるマスと角を取られるマスを並べること", () => {
    const replyChoices = steps[1]!.cellIndices.map(
      (cellIndex) =>
        findTsumeReversiMove(getBoard(replyStart), "black", cellIndex) !== null,
    );
    const passChoices = steps[2]!.cellIndices.map((cellIndex) => ({
      whitePasses: passesWhite(passStart, cellIndex),
      cornerTaken: hasTsumeReversiCornerStone(
        getBoard(playBlack(passStart, cellIndex)),
        "white",
      ),
    }));

    expect(replyChoices).toEqual([true, false]);
    expect(passChoices).toEqual([
      { whitePasses: true, cornerTaken: false },
      { whitePasses: false, cornerTaken: true },
    ]);
  });

  test("指していないマスは、置けるマスでも受けないこと", () => {
    const placeable = listTsumeReversiMoves(getBoard(playing), "black")
      .map(({ cellIndex }) => cellIndex)
      .filter((cellIndex) => cellIndex !== steps[0]!.cellIndices[0]);

    const pressed = placeable.map((cellIndex) =>
      perform(playing, { type: "press", cellIndex }),
    );

    expect(placeable.length).toBeGreaterThan(0);
    expect(pressed.every((next) => next === playing)).toBe(true);
  });

  test("手の結果を見届ける間は、一言を替えず、次のマスも受けないこと", () => {
    const placed = perform(playing, { type: "press", cellIndex: 28 });
    const pressedAgain = perform(placed, { type: "press", cellIndex: 35 });

    expect(getHeadline(placed)).toBe(getHeadline(playing));
    expect(pressedAgain).toBe(placed);
  });

  const readingCases = [
    ["2つ目", playBlack(replyStart, steps[1]!.cellIndices[0]), passStart],
    ["3つ目", playBlack(passStart, steps[2]!.cellIndices[0]), released],
  ] as const;

  test.each(readingCases)(
    "%sの手順の結果の一言が、どの空いたマスにも白を置けない盤で出て、盤を押しても、次へと同じに進むこと",
    (_, reading, next) => {
      const whiteMoves = listTsumeReversiMoves(getBoard(reading), "white");
      const pressed = perform(reading, { type: "press", cellIndex: 24 });

      expect(reading.boardState.stage).toBe("reading");
      expect(whiteMoves).toEqual([]);
      expect(pressed).toEqual(next);
    },
  );

  test("最後の手順で選ばなかったマスに置くと、一言のとおり左下の角を取られること", () => {
    const lostBoard = getBoard(playBlack(passStart, steps[2]!.cellIndices[1]!));

    expect(getTsumeReversiStone(lostBoard, 30)).toBe("white");
  });

  test("角を取られた後も、黒が休みにならないこと", () => {
    const lost = playBlack(passStart, steps[2]!.cellIndices[1]!);

    expect(lost.boardState.session.lastPlacement?.side).toBe("white");
    expect(canTsumeReversiSideMove(getBoard(lost), "black")).toBe(true);
  });

  test("はさめないマスを選ぶと、盤を変えずに、はさめないことを言うこと", () => {
    const violated = playBlack(replyStart, steps[1]!.cellIndices[1]!);

    expect(violated.violated).toBe(true);
    expect(getBoard(violated)).toBe(getBoard(replyStart));
    expect(getHeadline(violated)).toBe("そのマスに置いても\n白をはさめません");
  });

  test("角を取られるマスを選ぶと、そのことを言い、待ったで手順の始めに戻れること", () => {
    const lost = playBlack(passStart, steps[2]!.cellIndices[1]!);
    const undone = perform(lost, { type: "undo" });

    expect(getHeadline(lost)).toBe(
      "角の白ははさめないので\n最後まで白のまま残ります",
    );
    expect(getBoard(undone)).toBe(getBoard(passStart));
    expect(getHeadline(undone)).toBe(steps[2]!.message.headline);
  });

  test("正しく進んでいる間は、手順の前の盤へ待ったで戻さないこと", () => {
    const undoable = canUndoTsumeReversiTutorial(
      getTutorialSituation(tsumeReversiTutorial, passStart),
      passStart.boardState,
    );
    const undone = perform(passStart, { type: "undo" });

    expect(undoable).toBe(false);
    expect(undone).toBe(passStart);
  });
});

describe("手を離した後", () => {
  /** 黒の番の進み具合を、置けるマスの全部の順で集める。 */
  function listBlackTurns(): Progress[] {
    const turns: Progress[] = [];
    function visit(progress: Progress): void {
      if (progress.phase !== "playing") return;
      turns.push(progress);
      if (isTsumeReversiTutorialLost(progress.boardState)) return;
      for (const { cellIndex } of listTsumeReversiMoves(
        getBoard(progress),
        "black",
      )) {
        visit(playBlack(progress, cellIndex));
      }
    }
    visit(released);
    return turns;
  }
  const turns = listBlackTurns();

  test("始めに置けるマスに、白が休みになるマスとならないマスの両方があること", () => {
    const passes = listTsumeReversiMoves(getBoard(released), "black").map(
      ({ cellIndex }) => passesWhite(released, cellIndex),
    );

    expect(new Set(passes)).toEqual(new Set([true, false]));
  });

  test("白が休みになるマスに置き続けると、ゴールの盤になること", () => {
    let progress = released;
    while (progress.phase === "playing") {
      const choice = listTsumeReversiMoves(getBoard(progress), "black").find(
        ({ cellIndex }) => passesWhite(progress, cellIndex),
      );
      if (choice === undefined) break;
      progress = playBlack(progress, choice.cellIndex);
    }

    expect(progress.phase).toBe("solved");
    expect(formatTsumeReversiBoard(getBoard(progress))).toBe(
      formatTsumeReversiBoard(tsumeReversiTutorial.goal().session.puzzleState),
    );
  });

  test("白が残って行き詰まると、そのことを言い、待ったを続けると全部黒にできる盤に戻れること", () => {
    const stuckTurns = turns.filter(
      ({ boardState }) =>
        getTsumeReversiSessionPhase(boardState.session) === "stuck",
    );

    const described = stuckTurns.map((stuck) => {
      let progress = stuck;
      while (
        canUndoTsumeReversiTutorial(
          getTutorialSituation(tsumeReversiTutorial, progress),
          progress.boardState,
        )
      ) {
        progress = perform(progress, { type: "undo" });
      }
      return {
        headline: getHeadline(stuck),
        hint: findTsumeReversiTutorialHint(progress.boardState).target.type,
      };
    });

    expect(stuckTurns.length).toBeGreaterThan(0);
    expect(described).toEqual(
      stuckTurns.map(() => ({
        headline: "白が残っているのに\n黒も白も置けなくなりました",
        hint: "cell",
      })),
    );
  });

  test("待ったを何度しても、手を離したときの盤より前には戻らないこと", () => {
    let progress = playBlack(released, 24);
    for (let count = 0; count < 3; count += 1) {
      progress = perform(progress, { type: "undo" });
    }

    expect(getBoard(progress)).toBe(getBoard(released));
    expect(progress.violated).toBe(false);
  });

  test("ヒントが、全部黒になるマスと、白が休みになるマスを言い分け、置くとそのとおりになること", () => {
    const hinted = turns.flatMap((progress) => {
      const { target, message } = findTsumeReversiTutorialHint(
        progress.boardState,
      );
      return target.type === "cell"
        ? [
            {
              headline: message.headline,
              cleared: playBlack(progress, target.cellIndex).phase === "solved",
              whitePasses: passesWhite(progress, target.cellIndex),
            },
          ]
        : [];
    });

    expect(hinted).toEqual([
      {
        headline: "このマスに黒を置くと\n白が休みになります",
        cleared: false,
        whitePasses: true,
      },
      {
        headline: "このマスに黒を置くと\n残りの白が全部黒に変わります",
        cleared: true,
        whitePasses: true,
      },
    ]);
  });

  test("もう全部黒にできない盤では、ヒントが待ったを勧めること", () => {
    const { target, message } = findTsumeReversiTutorialHint(
      playBlack(released, 30).boardState,
    );

    expect(target).toEqual({ type: "undo" });
    expect(message.headline).toBe("この盤面からは\n全部黒に変えられません");
  });

  test("置けない空きマスを押すと、盤を変えずに、はさめないことを言うこと", () => {
    const progress = playBlack(released, 24);

    const violated = playBlack(progress, 30);

    expect(getHeadline(violated)).toBe("そのマスに置いても\n白をはさめません");
    expect(getBoard(violated)).toBe(getBoard(progress));
  });

  test("ヒントのマスに置き続けると、解き終えること", () => {
    let progress = released;
    while (progress.phase === "playing") {
      const { target } = findTsumeReversiTutorialHint(progress.boardState);
      if (target.type === "undo") break;
      progress = playBlack(progress, target.cellIndex);
    }

    expect(progress.phase).toBe("solved");
  });
});

test("導入のゴールの盤面が、空いたマスを残した全部黒の盤であること", () => {
  const { puzzleState } = tsumeReversiTutorial.goal().session;

  const notation = formatTsumeReversiBoard(puzzleState);

  expect(isTsumeReversiAllBlack(puzzleState)).toBe(true);
  expect(notation).toContain(".");
});

test("黒をどこに置いても、白がすぐに置く所を決められること", () => {
  const readBoardCount = findMostReadBoardCount(getBoard(playing));

  expect(readBoardCount).toBeLessThanOrEqual(READ_BOARD_LIMIT);
});
