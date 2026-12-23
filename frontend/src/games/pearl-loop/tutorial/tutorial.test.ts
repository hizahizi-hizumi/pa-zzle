import { isPearlLoopSolved } from "@/games/pearl-loop/puzzle/rules";
import {
  findPearlLoopTutorialHint,
  getPearlLoopTutorialBoardStatus,
  getPearlLoopTutorialProgressRatio,
  listPearlLoopTutorialCues,
  type PearlLoopTutorialAction,
  pearlLoopTutorial,
  pearlLoopTutorialBoard,
} from "@/games/pearl-loop/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
} from "@/games/tutorial";

function trace(...cells: readonly number[]): PearlLoopTutorialAction[] {
  const [start = 0, ...rest] = cells;
  return [
    { type: "begin-stroke", cell: start },
    ...rest.map((cell) => ({ type: "move-stroke", cell }) as const),
    { type: "end-stroke" },
  ];
}

const started = finishTutorialIntro(startTutorial(pearlLoopTutorial));

function performAll(
  actions: readonly PearlLoopTutorialAction[],
  progress = started,
) {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(pearlLoopTutorial, current, action),
    progress,
  );
}

const blackStroke = trace(10, 5, 0, 1, 2);
const whiteStroke = trace(2, 3, 4, 9);
const loopStroke = trace(10, 15, 16, 17);
/** 4列目の、上の白い真珠と黒い真珠の間。横の辺 16 本の後の、縦の辺の4本目。 */
const crossEdge = 19;
const handedOver = performAll([
  ...blackStroke,
  ...whiteStroke,
  ...loopStroke,
  { type: "tap", edge: crossEdge },
]);

describe("pearlLoopTutorial", () => {
  test("ゴールの盤面が、本番の判定でクリアになること", () => {
    const { session } = pearlLoopTutorial.goal();

    const solved = isPearlLoopSolved(
      pearlLoopTutorialBoard,
      session.puzzleState,
    );

    expect(solved).toBe(true);
  });

  test("示した糸を引くと次の手順へ進み、手順のルールを手に入れること", () => {
    const progress = performAll(blackStroke);

    expect(progress.stepIndex).toBe(1);
    expect(progress.earnedRuleIds).toEqual(["black", "white"]);
  });

  test("手順に無い変化は、押してもなぞっても起こさないこと", () => {
    const progress = performAll([
      { type: "tap", edge: crossEdge },
      { type: "tap", edge: 0 },
      ...trace(17, 18, 19),
    ]);

    expect(progress.boardState.session.puzzleState).toEqual(
      started.boardState.session.puzzleState,
    );
  });

  test("引いてある糸の手前からなぞっても、その糸を消さずに続きを引けること", () => {
    const progress = performAll([...blackStroke, ...trace(0, 1, 2, 3, 4, 9)]);

    const drawnRatio = getPearlLoopTutorialProgressRatio(progress.boardState);

    expect(progress.stepIndex).toBe(2);
    expect(drawnRatio).toBe(7 / 20);
  });

  test.each([
    [
      "順回り",
      trace(
        ...[10, 5, 0, 1, 2, 3, 4, 9, 14, 19, 18, 13, 8, 7, 6, 11, 12, 17, 16],
        ...[15, 10],
      ),
      { stepIndex: 3, drawnRatio: 10 / 20 },
    ],
    [
      "逆回り",
      trace(
        ...[10, 15, 16, 17, 12, 11, 6, 7, 8, 13, 18, 19, 14, 9, 4, 3, 2, 1, 0],
        ...[5, 10],
      ),
      { stepIndex: 1, drawnRatio: 4 / 20 },
    ],
  ])(
    "手を引いている間に答えの輪を%sに一筆でなぞっても、解き終えずに手順の糸だけを引くこと",
    (_, stroke, expected) => {
      const { phase, stepIndex, boardState } = performAll(stroke);

      expect(phase).toBe("playing");
      expect(boardState.session.status).toBe("playing");
      expect({
        stepIndex,
        drawnRatio: getPearlLoopTutorialProgressRatio(boardState),
      }).toEqual(expected);
    },
  );

  test("全部の手順を終えると、残りを自由に引けるようにすること", () => {
    const situation = getTutorialSituation(pearlLoopTutorial, handedOver);

    expect(situation.step).toBeNull();
    expect(handedOver.phase).toBe("playing");
  });

  test("残りの糸をなぞって輪を閉じると、解き終えること", () => {
    const progress = performAll(
      [...trace(17, 12, 11, 6, 7, 8, 13, 18), ...trace(18, 19, 14, 9)],
      handedOver,
    );

    expect(progress.phase).toBe("solved");
    expect(getPearlLoopTutorialProgressRatio(progress.boardState)).toBe(1);
  });

  test.each([
    ["枝分かれ", trace(5, 6), "糸が枝分かれしています"],
    [
      "黒い真珠の決まり破り",
      trace(7, 8, 9),
      "赤い印の黒い真珠が、決まりに合っていません",
    ],
    [
      "早く閉じた輪",
      trace(17, 18, 19, 14, 9),
      "全部の真珠を通る前に、輪が閉じています",
    ],
  ])(
    "手を離した後の%sを、どのルールに当たったかで言うこと",
    (_, stroke, headline) => {
      const progress = performAll(stroke, handedOver);

      const message = getTutorialMessage(pearlLoopTutorial, progress, {
        entry: "home",
        violationSettled: true,
      });

      expect(progress.violated).toBe(true);
      expect(message.headline).toBe(headline);
    },
  );
});

describe("getPearlLoopTutorialBoardStatus", () => {
  test("まだ示していないルールの真珠を、合ったとも破ったとも知らせないこと", () => {
    const { pearlStates } = getPearlLoopTutorialBoardStatus(
      { earnedRuleIds: ["black"] },
      pearlLoopTutorial.goal(),
    );

    expect(pearlStates.filter((state) => state !== null)).toEqual([
      "satisfied",
      "pending",
      "satisfied",
      "pending",
    ]);
  });
});

describe("listPearlLoopTutorialCues", () => {
  test("手順の中で、まだ終えていない境目にだけ印を出し、最初の1つになぞる指を添えること", () => {
    const progress = performAll(trace(0, 1, 2));

    const cues = listPearlLoopTutorialCues(
      getTutorialSituation(pearlLoopTutorial, progress),
      progress.boardState,
    );

    expect(cues).toEqual([
      { edge: 21, kind: "trace", direction: "up" },
      { edge: 16, kind: "mark" },
    ]);
  });
});

describe("findPearlLoopTutorialHint", () => {
  test("まだ引いていない答えの糸を示すこと", () => {
    const hint = findPearlLoopTutorialHint(handedOver.boardState);

    expect(hint?.cue).toEqual({ edge: 5, kind: "trace", direction: "right" });
  });

  test("答えに無い糸があれば、その糸を示すこと", () => {
    const { boardState } = performAll(trace(12, 13), handedOver);

    const hint = findPearlLoopTutorialHint(boardState);

    expect(hint?.message.headline).toBe("ここには糸を通しません");
  });
});
