import { pressPipePuzzleSessionCell } from "@/games/pipe-puzzle/play/operation";
import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";
import {
  createPipePuzzleSession,
  togglePipePuzzleSessionLock,
  turnPipePuzzleSessionPipe,
} from "@/games/pipe-puzzle/session/session";

const { board, turns } = parsePipePuzzleGrid(["┌┬╴", "╴└╴"]);
const initial = createPipePuzzleSession({ board, initialTurns: turns }, 1_000);
const locked = togglePipePuzzleSessionLock(initial, 0);
const cleared = turnPipePuzzleSessionPipe(initial, 3, 2_000);

describe("pressPipePuzzleSessionCell", () => {
  const changedCases = [
    ["回す側で、固定していないパイプ", initial, "turn", "turned"],
    ["固定する側で、固定していないパイプ", initial, "lock", "locked"],
    ["固定する側で、固定したパイプ", locked, "lock", "unlocked"],
  ] as const;

  test.each(changedCases)(
    "%sを押すと、盤面を変え、起きたことを返すこと",
    (_, session, inputMode, expected) => {
      const pressed = pressPipePuzzleSessionCell(session, {
        inputMode,
        cellIndex: 0,
        pressedAt: 3_000,
      });

      expect(pressed.kind).toBe(expected);
      expect(pressed.session).not.toBe(session);
    },
  );

  const unchangedCases = [
    ["回す側で、固定したパイプ", locked, "turn", 0, "blocked"],
    ["盤の外", initial, "turn", 6, null],
    ["固定する側で、盤の外", initial, "lock", 6, null],
    ["クリアした盤のパイプ", cleared, "turn", 0, null],
  ] as const;

  test.each(unchangedCases)(
    "%sを押すと、session をそのまま返すこと",
    (_, session, inputMode, cellIndex, expected) => {
      const pressed = pressPipePuzzleSessionCell(session, {
        inputMode,
        cellIndex,
        pressedAt: 3_000,
      });

      expect(pressed).toEqual({ session, kind: expected });
      expect(pressed.session).toBe(session);
    },
  );
});
