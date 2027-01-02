import { createUnlockedPipePuzzleState } from "@/games/pipe-puzzle/puzzle/board";
import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";
import {
  togglePipePuzzleLock,
  turnPipePuzzlePipe,
} from "@/games/pipe-puzzle/puzzle/transitions";

const { board, turns } = parsePipePuzzleGrid(["┌─╴", "╵└╴"]);
const initial = createUnlockedPipePuzzleState(turns);
const locked = togglePipePuzzleLock(board, initial, 0);
const outsideCells = [-1, 6];

describe("turnPipePuzzlePipe", () => {
  test("押したパイプだけを右に90度回すこと", () => {
    const turned = turnPipePuzzlePipe(board, initial, 0);

    expect(turned).toEqual({
      ...initial,
      turns: parsePipePuzzleGrid(["┐─╴", "╵└╴"]).turns,
    });
  });

  test("固定したパイプは回さず、渡した値をそのまま返すこと", () => {
    const turned = turnPipePuzzlePipe(board, locked, 0);

    expect(turned).toBe(locked);
  });

  test.each(outsideCells)(
    "盤の外の %i では、渡した値をそのまま返すこと",
    (cellIndex) => {
      const turned = turnPipePuzzlePipe(board, initial, cellIndex);

      expect(turned).toBe(initial);
    },
  );
});

describe("togglePipePuzzleLock", () => {
  test("向きを変えずに固定し、もう一度で外すこと", () => {
    const unlocked = togglePipePuzzleLock(board, locked, 0);

    expect(locked).toEqual({
      turns,
      locks: [true, false, false, false, false, false],
    });
    expect(unlocked).toEqual(initial);
  });

  test.each(outsideCells)(
    "盤の外の %i では、渡した値をそのまま返すこと",
    (cellIndex) => {
      const toggled = togglePipePuzzleLock(board, initial, cellIndex);

      expect(toggled).toBe(initial);
    },
  );
});
