import {
  createEmptyLightsOffCellFlags,
  type LightsOffCellFlags,
  listFlaggedLightsOffCells,
} from "@/games/lights-off/puzzle/board";
import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";
import {
  applyLightsOffPresses,
  areAllLightsOff,
  listLightsOffAffectedCells,
  toggleLightsOffPress,
} from "@/games/lights-off/puzzle/rules";
import {
  createProblemSeededRandom,
  shuffleProblemValues,
} from "@/games/problem-seed";

const { board } = parseLightsOffGrid(["----", "-.--", "----", "----"]);
const holeCellIndex = 5;
const noPresses = createEmptyLightsOffCellFlags(board);

function pressAll(cellIndices: readonly number[]): LightsOffCellFlags {
  return cellIndices.reduce<LightsOffCellFlags>(
    (presses, cellIndex) => toggleLightsOffPress(board, presses, cellIndex),
    noPresses,
  );
}

describe("listLightsOffAffectedCells", () => {
  const cases = [
    ["内側のマスでは、自分と上下左右", 10, [10, 6, 9, 11, 14]],
    ["角のマスでは、盤の外を除いた3マス", 0, [0, 1, 4]],
    ["右端のマスでは、次の行の左端を除いた4マス", 7, [7, 3, 6, 11]],
    ["穴の隣のマスでは、穴を除いたマス", 1, [1, 0, 2]],
    ["穴では、何も", holeCellIndex, []],
    ["盤の外では、何も", 16, []],
  ] as const;

  test.each(cases)("%s返すこと", (_, cellIndex, expected) => {
    const affected = listLightsOffAffectedCells(board, cellIndex);

    expect(affected).toEqual(expected);
  });
});

describe("toggleLightsOffPress", () => {
  test("押したマスに印を付け、もう一度押すと外すこと", () => {
    const once = toggleLightsOffPress(board, noPresses, 10);
    const twice = toggleLightsOffPress(board, once, 10);

    expect(listFlaggedLightsOffCells(once)).toEqual([10]);
    expect(twice).toEqual(noPresses);
  });

  test("穴を押しても、渡した値をそのまま返すこと", () => {
    const presses = toggleLightsOffPress(board, noPresses, holeCellIndex);

    expect(presses).toBe(noPresses);
  });
});

describe("applyLightsOffPresses", () => {
  const { flags: initialLights } = parseLightsOffGrid([
    "#-#-",
    "-.##",
    "--#-",
    "#--#",
  ]);
  const cellIndices = noPresses.flatMap((_, cellIndex) =>
    cellIndex === holeCellIndex ? [] : [cellIndex],
  );
  const random = createProblemSeededRandom("lights-off-rules");
  const sequences = Array.from({ length: 20 }, () => {
    const picked = shuffleProblemValues(cellIndices, random).slice(0, 8);
    return {
      sequence: picked,
      reordered: shuffleProblemValues(picked, random),
    };
  });

  test("押したマスと上下左右の明かりだけを入れ替え、穴に明かりを付けないこと", () => {
    const lights = applyLightsOffPresses(board, initialLights, pressAll([6]));

    expect(lights).toEqual(
      parseLightsOffGrid(["#---", "-.--", "----", "#--#"]).flags,
    );
  });

  test("押す順番を変えても、同じ明かりになること", () => {
    const pairs = sequences.map(({ sequence, reordered }) =>
      [sequence, reordered].map((cells) =>
        cells.reduce<LightsOffCellFlags>(
          (lights, cellIndex) =>
            applyLightsOffPresses(board, lights, pressAll([cellIndex])),
          initialLights,
        ),
      ),
    );

    expect(pairs.map(([, reordered]) => reordered)).toEqual(
      pairs.map(([sequence]) => sequence),
    );
  });

  test("1マスずつ順に押した明かりと、まとめて求めた明かりが同じになること", () => {
    const atOnce = sequences.map(({ sequence }) =>
      applyLightsOffPresses(board, initialLights, pressAll(sequence)),
    );

    expect(atOnce).toEqual(
      sequences.map(({ sequence }) =>
        sequence.reduce<LightsOffCellFlags>(
          (lights, cellIndex) =>
            applyLightsOffPresses(board, lights, pressAll([cellIndex])),
          initialLights,
        ),
      ),
    );
  });

  test("同じマスを2回押すと、押す前の明かりに戻ること", () => {
    const restored = cellIndices.map((cellIndex) => {
      const once = pressAll([cellIndex]);
      return applyLightsOffPresses(
        board,
        applyLightsOffPresses(board, initialLights, once),
        once,
      );
    });

    expect(restored).toEqual(cellIndices.map(() => initialLights));
  });
});

describe("areAllLightsOff", () => {
  const cases = [
    ["1つも点いていなければ、消えた", noPresses, true],
    ["1つでも点いていれば、消えていない", pressAll([15]), false],
  ] as const;

  test.each(cases)("%sとみなすこと", (_, lights, expected) => {
    const allOff = areAllLightsOff(lights);

    expect(allOff).toBe(expected);
  });
});
