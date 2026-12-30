import type { LightsOffProblem } from "@/games/lights-off/problem/problem";
import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";
import {
  canRestartLightsOffSession,
  createLightsOffSession,
  getLightsOffSessionResult,
  type LightsOffSession,
  pressLightsOffSessionCell,
  restartLightsOffSession,
} from "@/games/lights-off/session/session";

/** 左上と右下を押すと全部消える。 */
const { board, flags: initialLights } = parseLightsOffGrid([
  "##-",
  "#-#",
  "-##",
]);
const problem: LightsOffProblem = { board, initialLights };
const outsideCellIndex = 9;
const initial = createLightsOffSession(problem, 1_000);

function pressCells(
  session: LightsOffSession,
  cellIndices: readonly number[],
): LightsOffSession {
  return cellIndices.reduce(
    (current, cellIndex, index) =>
      pressLightsOffSessionCell(current, cellIndex, 2_000 + index * 100),
    session,
  );
}

const cleared = pressCells(initial, [0, 8]);

describe("pressLightsOffSessionCell", () => {
  test("押したマスと上下左右の明かりを入れ替えること", () => {
    const pressed = pressLightsOffSessionCell(initial, 1, 2_000);

    expect(pressed.puzzleState).toEqual(
      parseLightsOffGrid(["--#", "###", "-##"]).flags,
    );
    expect(pressed.status).toBe("playing");
  });

  test("盤の外のマスを押しても、同じ session を返すこと", () => {
    const pressed = pressLightsOffSessionCell(initial, outsideCellIndex, 2_000);

    expect(pressed).toBe(initial);
  });

  test("明かりが全部消えたら、クリアにして終了時刻を決めること", () => {
    const last = pressLightsOffSessionCell(pressCells(initial, [0]), 8, 5_000);

    expect(last.status).toBe("cleared");
    expect(last.clearedAt).toBe(5_000);
  });

  test("クリアした後は、同じ session を返すこと", () => {
    const pressed = pressLightsOffSessionCell(cleared, 1, 9_000);

    expect(pressed).toBe(cleared);
  });

  const moveCountCases = [
    ["違うマスを押した", [1, 2], 2],
    ["続けて同じマスを2回押した", [1, 1], 0],
    ["続けて同じマスを3回押した", [1, 1, 1], 1],
    ["ほかのマスを押してから、前のマスを押し直した", [1, 2, 1], 3],
    ["間で続けて押した手を挟んで、前のマスを押し直した", [1, 2, 2, 1], 2],
  ] as const;

  test.each(moveCountCases)(
    "%sとき、手数を数えること",
    (_, cellIndices, expected) => {
      const pressed = pressCells(initial, cellIndices);

      expect(pressed.moveCount).toBe(expected);
    },
  );

  test("1マス押した後のプレイを保存して読み戻しても、続けて同じマスを押した手を数えないこと", () => {
    const restored: LightsOffSession = JSON.parse(
      JSON.stringify(pressCells(initial, [1])),
    );

    const pressed = pressCells(restored, [1]);

    expect(pressed.moveCount).toBe(0);
  });
});

describe("restartLightsOffSession", () => {
  test("始めの明かりに戻し、時刻と手数を残し、戻した直後に同じマスを押した手も数えること", () => {
    const restarted = restartLightsOffSession(pressCells(initial, [1, 2]));
    const pressed = pressCells(restarted, [2]);

    expect(restarted.puzzleState).toEqual(initialLights);
    expect(restarted).toMatchObject({ startedAt: 1_000, moveCount: 2 });
    expect(pressed.moveCount).toBe(3);
  });

  const unrestartableSessions = [
    ["まだ押していない", initial],
    ["押して元に戻した", pressCells(initial, [1, 1])],
    ["クリアした", cleared],
  ] as const;

  test.each(unrestartableSessions)("%s盤では、何もしないこと", (_, session) => {
    const restarted = restartLightsOffSession(session);
    const restartable = canRestartLightsOffSession(session);

    expect(restarted).toBe(session);
    expect(restartable).toBe(false);
  });
});

describe("getLightsOffSessionResult", () => {
  test("クリアしたプレイの時間と手数を返すこと", () => {
    const result = getLightsOffSessionResult(cleared);

    expect(result).toEqual({ elapsedMs: 1_100, moveCount: 2 });
  });

  test("クリアしていないプレイでは null を返すこと", () => {
    const result = getLightsOffSessionResult(initial);

    expect(result).toBeNull();
  });
});
