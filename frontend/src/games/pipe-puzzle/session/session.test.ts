import type { PipePuzzleProblem } from "@/games/pipe-puzzle/problem/problem";
import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";
import {
  canRestartPipePuzzleSession,
  createPipePuzzleSession,
  getPipePuzzleSessionResult,
  type PipePuzzleSession,
  restartPipePuzzleSession,
  togglePipePuzzleSessionLock,
  turnPipePuzzleSessionPipe,
} from "@/games/pipe-puzzle/session/session";

/** 右上と左下を1回ずつ回すと、全部に水が届く。 */
const { board, turns: initialTurns } = parsePipePuzzleGrid(["┌┬╷", "╴└╴"]);
const problem: PipePuzzleProblem = { board, initialTurns };
const outsideCellIndex = 6;
const initial = createPipePuzzleSession(problem, 1_000);

function turnPipes(
  session: PipePuzzleSession,
  cellIndices: readonly number[],
): PipePuzzleSession {
  return cellIndices.reduce(
    (current, cellIndex, index) =>
      turnPipePuzzleSessionPipe(current, cellIndex, 2_000 + index * 100),
    session,
  );
}

const almostCleared = turnPipes(initial, [2]);
const cleared = turnPipes(initial, [2, 3]);
const locked = togglePipePuzzleSessionLock(initial, 2);
/** 右上を回して固定し、左上も回した。 */
const played = togglePipePuzzleSessionLock(turnPipes(initial, [0, 2]), 2);

describe("turnPipePuzzleSessionPipe", () => {
  test("押したパイプを回し、回した回数を数えること", () => {
    const turned = turnPipePuzzleSessionPipe(initial, 2, 2_000);

    expect(turned.puzzleState.turns).toEqual(
      parsePipePuzzleGrid(["┌┬╴", "╴└╴"]).turns,
    );
    expect(turned).toMatchObject({ status: "playing", turnCount: 1 });
  });

  test("全部に水が届いたら、クリアにして終了時刻を決めること", () => {
    const last = turnPipePuzzleSessionPipe(almostCleared, 3, 5_000);

    expect(last).toMatchObject({ status: "cleared", clearedAt: 5_000 });
  });

  const ignoredCases = [
    ["固定したパイプ", locked, 2],
    ["盤の外のマス", initial, outsideCellIndex],
    ["クリアした盤のパイプ", cleared, 0],
  ] as const;

  test.each(ignoredCases)(
    "%sを押しても、同じ session を返すこと",
    (_, session, cellIndex) => {
      const turned = turnPipePuzzleSessionPipe(session, cellIndex, 9_000);

      expect(turned).toBe(session);
    },
  );
});

describe("togglePipePuzzleSessionLock", () => {
  test("固定を付け外しし、回した回数に数えないこと", () => {
    const unlocked = togglePipePuzzleSessionLock(locked, 2);

    expect(locked.puzzleState.locks[2]).toBe(true);
    expect(locked.turnCount).toBe(0);
    expect(unlocked.puzzleState).toEqual(initial.puzzleState);
  });

  const ignoredCases = [
    ["盤の外のマス", initial, outsideCellIndex],
    ["クリアした盤のパイプ", cleared, 0],
  ] as const;

  test.each(ignoredCases)(
    "%sでは、同じ session を返すこと",
    (_, session, cellIndex) => {
      const toggled = togglePipePuzzleSessionLock(session, cellIndex);

      expect(toggled).toBe(session);
    },
  );
});

describe("restartPipePuzzleSession", () => {
  test("最初の向きに戻して固定を全部外し、時刻と回した回数を残すこと", () => {
    const restarted = restartPipePuzzleSession(played);

    expect(restarted.puzzleState).toEqual(initial.puzzleState);
    expect(restarted).toMatchObject({
      startedAt: 1_000,
      turnCount: 2,
      restartCount: 1,
    });
  });

  test("向きが最初のままでも、固定があれば外すこと", () => {
    const restarted = restartPipePuzzleSession(locked);

    expect(restarted.puzzleState).toEqual(initial.puzzleState);
  });

  const unrestartableSessions = [
    ["まだ触っていない", initial],
    ["ひと回りして最初の向きに戻した", turnPipes(initial, [0, 0, 0, 0])],
    ["クリアした", cleared],
  ] as const;

  test.each(unrestartableSessions)("%s盤では、何もしないこと", (_, session) => {
    const restarted = restartPipePuzzleSession(session);
    const restartable = canRestartPipePuzzleSession(session);

    expect(restarted).toBe(session);
    expect(restartable).toBe(false);
  });
});

describe("getPipePuzzleSessionResult", () => {
  test("クリアしたプレイの時間と回数を返すこと", () => {
    const result = getPipePuzzleSessionResult(cleared);

    expect(result).toEqual({ elapsedMs: 1_100, turnCount: 2, restartCount: 0 });
  });

  test("クリアしていないプレイでは null を返すこと", () => {
    const result = getPipePuzzleSessionResult(initial);

    expect(result).toBeNull();
  });
});
