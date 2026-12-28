import type { LightsOffProblem } from "@/games/lights-off/problem/problem";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";
import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";
import {
  canRestartLightsOffSession,
  createLightsOffSession,
  getLightsOffSessionLights,
  getLightsOffSessionResult,
  type LightsOffSession,
  pressLightsOffSessionCell,
  restartLightsOffSession,
} from "@/games/lights-off/session/session";

/** 左上と右下を押すと全部消える。真ん中は穴。 */
const { board, flags: initialLights } = parseLightsOffGrid([
  "##-",
  "#.#",
  "-##",
]);
const problem: LightsOffProblem = { board, initialLights };
const holeCellIndex = 4;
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
  test("押したマスに印を付け、そのマスと上下左右の明かりを入れ替え、押した回数を数えること", () => {
    const pressed = pressLightsOffSessionCell(initial, 1, 2_000);
    const lights = getLightsOffSessionLights(pressed);

    expect(listFlaggedLightsOffCells(pressed.puzzleState)).toEqual([1]);
    expect(lights).toEqual(parseLightsOffGrid(["--#", "#.#", "-##"]).flags);
    expect(pressed.pressCount).toBe(1);
    expect(pressed.status).toBe("playing");
  });

  test("穴を押しても、同じ session を返すこと", () => {
    const pressed = pressLightsOffSessionCell(initial, holeCellIndex, 2_000);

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

  const removedMarkCases = [
    ["印を付けたまま", [1, 2], 0],
    ["付けた印をすぐ消した", [1, 1], 0],
    ["ほかのマスを押してから印を消した", [1, 2, 1], 1],
    ["ほかのマスを押して戻してから印を消した", [1, 2, 2, 1], 1],
    ["消した印をすぐ付け直した", [1, 2, 1, 1], 0],
    ["消した印をすぐ付け直してまた消した", [1, 2, 1, 1, 1], 1],
    ["消した印をほかのマスを押してから付け直した", [1, 2, 1, 3, 1], 1],
    ["付けたばかりの印を何度も消して付け直した", [1, 1, 1, 1, 1], 0],
    ["すぐ付け直した印を、ほかのマスを押してから消した", [1, 2, 1, 1, 2, 1], 2],
  ] as const;

  test.each(removedMarkCases)(
    "%sとき、後から消した印を数えること",
    (_, cellIndices, expected) => {
      const pressed = pressCells(initial, cellIndices);

      expect(pressed.removedMarkCount).toBe(expected);
    },
  );

  test("消した直後のプレイを保存して読み戻しても、すぐ付け直した印を数えないこと", () => {
    const restored: LightsOffSession = JSON.parse(
      JSON.stringify(pressCells(initial, [1, 2, 1])),
    );

    const pressed = pressCells(restored, [1]);

    expect(restored.removedMarkCount).toBe(1);
    expect(pressed.removedMarkCount).toBe(0);
  });

  describe("1マス押せば消える5×5の盤の場合", () => {
    const session = createLightsOffSession(
      {
        board: { size: 5, holeCellIndices: [] },
        initialLights: parseLightsOffGrid([
          "-----",
          "--#--",
          "-###-",
          "--#--",
          "-----",
        ]).flags,
      },
      1_000,
    );
    // 全部押しても、明かりが始めと変わらない組。
    const unchangingCells = [0, 1, 3, 4, 10, 11, 13, 14, 20, 21, 23, 24];

    test("13マス押す遠回りの消し方でも、クリアにすること", () => {
      const detoured = pressCells(session, [...unchangingCells, 12]);
      const result = getLightsOffSessionResult(detoured);

      expect(detoured.status).toBe("cleared");
      expect(result?.markedCellCount).toBe(13);
    });
  });
});

describe("restartLightsOffSession", () => {
  test("始めの盤に戻し、時刻と押した回数を残し、付いていた印を全部、後から消した印に数えること", () => {
    const restarted = restartLightsOffSession(pressCells(initial, [1, 2, 3]));
    const lights = getLightsOffSessionLights(restarted);

    expect(lights).toEqual(initialLights);
    expect(restarted.puzzleState).toEqual(initial.puzzleState);
    expect(restarted).toMatchObject({
      startedAt: 1_000,
      pressCount: 3,
      removedMarkCount: 3,
      restartCount: 1,
    });
  });

  test("消した直後に盤面を戻してから同じマスを押しても、数えた印を戻さないこと", () => {
    const restarted = restartLightsOffSession(pressCells(initial, [1, 2, 1]));
    const pressed = pressCells(restarted, [1]);

    expect(restarted.removedMarkCount).toBe(2);
    expect(pressed.removedMarkCount).toBe(2);
  });

  const unrestartableSessions = [
    ["まだ押していない", initial],
    ["押して戻し、印が無い", pressCells(initial, [1, 1])],
    ["クリアした", cleared],
  ] as const;

  test.each(unrestartableSessions)(
    "%s盤では、何もせず回数も数えないこと",
    (_, session) => {
      const restarted = restartLightsOffSession(session);
      const restartable = canRestartLightsOffSession(session);

      expect(restarted).toBe(session);
      expect(restartable).toBe(false);
    },
  );
});

describe("getLightsOffSessionResult", () => {
  const finished = pressCells(
    restartLightsOffSession(pressCells(initial, [1, 2])),
    [0, 8],
  );

  test("クリアしたプレイの事実を返すこと", () => {
    const result = getLightsOffSessionResult(finished);

    expect(result).toEqual({
      elapsedMs: 1_100,
      pressCount: 4,
      markedCellCount: 2,
      removedMarkCount: 2,
      restartCount: 1,
    });
  });

  test("クリアしていないプレイでは null を返すこと", () => {
    const result = getLightsOffSessionResult(initial);

    expect(result).toBeNull();
  });
});
