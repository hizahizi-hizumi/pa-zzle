import type { PegSolitaireProblem } from "@/games/peg-solitaire/problem/problem";
import { pegSolitaireCrossBoard } from "@/games/peg-solitaire/puzzle/cross-board";
import { parsePegSolitaireGrid } from "@/games/peg-solitaire/puzzle/grid-notation";
import { listPegSolitaireJumps } from "@/games/peg-solitaire/puzzle/rules";
import {
  canRestartPegSolitaireSession,
  canUndoPegSolitaireSession,
  createPegSolitaireSession,
  getPegSolitaireSessionResult,
  jumpPegSolitaireSession,
  type PegSolitaireSession,
  restartPegSolitaireSession,
  undoPegSolitaireSession,
} from "@/games/peg-solitaire/session/session";
import {
  createProblemSeededRandom,
  pickProblemValue,
} from "@/games/problem-seed";

/** 穴の番号は左から 0〜5。1→2→3 の跳び、続けて 4→3→2 の跳びで1つになる。 */
const { board, pegs: initialPegs } = parsePegSolitaireGrid([".##.#."]);
const problem: PegSolitaireProblem = { board, initialPegs };
const initial = createPegSolitaireSession(problem, 1_000);
const jumped = jumpPegSolitaireSession(initial, { from: 1, to: 3 }, 2_000);
const cleared = jumpPegSolitaireSession(jumped, { from: 4, to: 2 }, 3_500);

function formatPegs({ puzzleState }: PegSolitaireSession): string {
  return puzzleState.map((peg) => (peg ? "#" : ".")).join("");
}

describe("jumpPegSolitaireSession", () => {
  test("ペグを跳ばし、跳び越したペグを消して、手を履歴に残すこと", () => {
    const session = jumpPegSolitaireSession(initial, { from: 1, to: 3 }, 2_000);

    expect(formatPegs(session)).toBe("...##.");
    expect(session.status).toBe("playing");
    expect(session.history).toEqual([{ from: 1, over: 2, to: 3 }]);
  });

  test("最後の1つになったら、クリアにして終了時刻を決めること", () => {
    const session = jumpPegSolitaireSession(jumped, { from: 4, to: 2 }, 3_500);

    expect(formatPegs(session)).toBe("..#...");
    expect(session.status).toBe("cleared");
    expect(session.clearedAt).toBe(3_500);
  });

  const refusedCases = [
    ["跳べない穴へ跳ばした", initial, { from: 1, to: 5 }],
    ["ペグの無い穴から跳ばした", initial, { from: 0, to: 2 }],
    ["クリアした後に跳ばした", cleared, { from: 2, to: 4 }],
  ] as const;

  test.each(refusedCases)(
    "%s手では、同じ session を返すこと",
    (_, session, move) => {
      const next = jumpPegSolitaireSession(session, move, 9_000);

      expect(next).toBe(session);
    },
  );
});

/** 真ん中だけ空いた十字の盤から、でたらめに選んだ手で行き詰まるまで跳び、通ってきた session を並べる。 */
function playRandomly(seed: string): PegSolitaireSession[] {
  const random = createProblemSeededRandom(seed);
  const passed = [
    createPegSolitaireSession(
      {
        board: pegSolitaireCrossBoard,
        initialPegs: pegSolitaireCrossBoard.holes.map(
          ({ row, column }) => row !== 3 || column !== 3,
        ),
      },
      1_000,
    ),
  ];
  for (;;) {
    const session = passed.at(-1)!;
    const jumps = listPegSolitaireJumps(
      pegSolitaireCrossBoard,
      session.puzzleState,
    );
    if (jumps.length === 0) {
      return passed;
    }
    passed.push(
      jumpPegSolitaireSession(session, pickProblemValue(jumps, random), 2_000),
    );
  }
}

describe("undoPegSolitaireSession", () => {
  const passed = playRandomly("peg-solitaire-undo");

  test("1手前の並びに戻し、取り消した手を1つ数えること", () => {
    const undone = undoPegSolitaireSession(jumped);

    expect(undone.puzzleState).toEqual(initialPegs);
    expect(undone).toMatchObject({
      history: [],
      startedAt: 1_000,
      undoCount: 1,
      restartCount: 0,
      retractedJumpCount: 1,
    });
  });

  test("でたらめに跳んでから待ったを続けると、通ってきた並びを逆にたどって始めに戻ること", () => {
    const undone = [passed.at(-1)!];
    while (canUndoPegSolitaireSession(undone.at(-1)!)) {
      undone.push(undoPegSolitaireSession(undone.at(-1)!));
    }

    expect(undone.map(formatPegs)).toEqual(passed.toReversed().map(formatPegs));
  });

  const unretractableSessions = [
    ["まだ跳んでいない", initial],
    ["クリアした", cleared],
  ] as const;

  test.each(unretractableSessions)("%s盤では、何もしないこと", (_, session) => {
    const undone = undoPegSolitaireSession(session);
    const undoable = canUndoPegSolitaireSession(session);

    expect(undone).toBe(session);
    expect(undoable).toBe(false);
  });
});

describe("restartPegSolitaireSession", () => {
  const { board: longBoard, pegs } = parsePegSolitaireGrid(["##.#.##.."]);
  const twoJumps = [
    { from: 0, to: 2 },
    { from: 2, to: 4 },
  ].reduce(
    (session, move) => jumpPegSolitaireSession(session, move, 2_000),
    createPegSolitaireSession({ board: longBoard, initialPegs: pegs }, 1_000),
  );

  test("始めの並びに戻し、なくなった手を全部、取り消した手に数えること", () => {
    const restarted = restartPegSolitaireSession(twoJumps);

    expect(restarted.puzzleState).toEqual(pegs);
    expect(restarted).toMatchObject({
      history: [],
      startedAt: 1_000,
      undoCount: 0,
      restartCount: 1,
      retractedJumpCount: 2,
    });
  });

  const unrestartableSessions = [
    ["まだ跳んでいない", initial],
    ["跳んだ手を待ったで全部戻した", undoPegSolitaireSession(jumped)],
    ["クリアした", cleared],
  ] as const;

  test.each(unrestartableSessions)("%s盤では、何もしないこと", (_, session) => {
    const restarted = restartPegSolitaireSession(session);
    const restartable = canRestartPegSolitaireSession(session);

    expect(restarted).toBe(session);
    expect(restartable).toBe(false);
  });
});

describe("getPegSolitaireSessionResult", () => {
  const retried = [
    undoPegSolitaireSession,
    (session: PegSolitaireSession) =>
      jumpPegSolitaireSession(session, { from: 1, to: 3 }, 3_000),
    restartPegSolitaireSession,
    (session: PegSolitaireSession) =>
      jumpPegSolitaireSession(session, { from: 1, to: 3 }, 4_000),
    (session: PegSolitaireSession) =>
      jumpPegSolitaireSession(session, { from: 4, to: 2 }, 5_000),
  ].reduce((session, operate) => operate(session), jumped);

  test("クリアしたプレイの時間と、取り消した手の数を返すこと", () => {
    const result = getPegSolitaireSessionResult(retried);

    expect(result).toEqual({
      elapsedMs: 4_000,
      undoCount: 1,
      restartCount: 1,
      retractedJumpCount: 2,
    });
  });

  test("クリアしていないプレイでは null を返すこと", () => {
    const result = getPegSolitaireSessionResult(jumped);

    expect(result).toBeNull();
  });
});
