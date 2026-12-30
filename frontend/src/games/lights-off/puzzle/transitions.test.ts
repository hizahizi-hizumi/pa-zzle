import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";
import { pressLightsOffCell } from "@/games/lights-off/puzzle/transitions";

const { board, flags: lights } = parseLightsOffGrid([
  "#---",
  "----",
  "--#-",
  "----",
]);
const outsideCellIndex = 16;

describe("pressLightsOffCell", () => {
  test("押したマスと上下左右の明かりを入れ替え、もう一度押すと元に戻すこと", () => {
    const once = pressLightsOffCell(board, lights, 10);
    const twice = pressLightsOffCell(board, once, 10);

    expect(once).toEqual(
      parseLightsOffGrid(["#---", "--#-", "-#-#", "--#-"]).flags,
    );
    expect(twice).toEqual(lights);
  });

  test("盤の外のマスを押しても、渡した値をそのまま返すこと", () => {
    const pressed = pressLightsOffCell(board, lights, outsideCellIndex);

    expect(pressed).toBe(lights);
  });
});
