import {
  canTsumeReversiSideMove,
  isTsumeReversiAllBlack,
} from "@/games/tsume-reversi/puzzle/rules";
import {
  findTsumeReversiTutorialHint,
  type TsumeReversiTutorialBoardState,
  type TsumeReversiTutorialRuleId,
  tsumeReversiTutorial,
} from "@/games/tsume-reversi/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  TsumeReversiTutorialRuleId,
  TsumeReversiTutorialBoardState
>;

function press(progress: Progress, cellIndex: number): Progress {
  return performTutorialAction(tsumeReversiTutorial, progress, { cellIndex });
}

const playing = finishTutorialIntro(startTutorial(tsumeReversiTutorial));
const released = press(playing, tsumeReversiTutorial.steps[0]!.cellIndex);

describe("チュートリアルの盤面", () => {
  test("ゴールの盤面が、全部黒であること", () => {
    const { board } = tsumeReversiTutorial.goal();

    const allBlack = isTsumeReversiAllBlack(board);

    expect(allBlack).toBe(true);
  });

  test("手を離した後、どの順に置いても、白が打てないまま全部黒になること", () => {
    const boards: Progress[] = [];
    function visit(progress: Progress): void {
      boards.push(progress);
      for (let cellIndex = 0; cellIndex < 36; cellIndex += 1) {
        const next = press(progress, cellIndex);
        if (next !== progress && !next.violated) visit(next);
      }
    }
    visit(released);

    const whiteTurns = boards.filter(({ boardState }) =>
      canTsumeReversiSideMove(boardState.board, "white"),
    );
    const deadEnds = boards.filter(
      ({ phase, boardState }) =>
        phase === "playing" &&
        !canTsumeReversiSideMove(boardState.board, "black"),
    );

    expect(whiteTurns).toEqual([]);
    expect(deadEnds).toEqual([]);
  });
});

describe("手を引く手順", () => {
  test("指しているマスに置くと、手を離すこと", () => {
    const next = press(playing, tsumeReversiTutorial.steps[0]!.cellIndex);

    expect(next.stepIndex).toBe(tsumeReversiTutorial.steps.length);
    expect(next.boardState.board).not.toEqual(playing.boardState.board);
  });

  test("指しているマスのほかは、置けるマスでも受けないこと", () => {
    const next = press(playing, 34);

    expect(next).toBe(playing);
  });
});

describe("手を離した後", () => {
  test("置けないマスを押すと、盤を変えずに理由を言うこと", () => {
    const violated = press(released, 11);
    const message = getTutorialMessage(tsumeReversiTutorial, violated, {
      entry: "home",
      violationSettled: true,
    });

    expect(violated.boardState).toBe(released.boardState);
    expect(message.headline).toBe("そのマスには置けません");
  });

  test("ヒントのマスに置き続けると、解き終えること", () => {
    let progress = released;
    while (progress.phase === "playing") {
      const cellIndex = findTsumeReversiTutorialHint(progress.boardState);
      if (cellIndex === null) break;
      progress = press(progress, cellIndex);
    }

    expect(progress.phase).toBe("solved");
  });
});
