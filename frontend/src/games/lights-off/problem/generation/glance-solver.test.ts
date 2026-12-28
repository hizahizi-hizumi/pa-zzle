import {
  listMostCrossLikeCells,
  solveLightsOffAtGlance,
} from "@/games/lights-off/problem/generation/glance-solver";
import { getLightsOffReadingBoard } from "@/games/lights-off/problem/generation/reading-board";
import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";
import { applyLightsOffPresses } from "@/games/lights-off/puzzle/rules";

describe("listMostCrossLikeCells", () => {
  const { board, flags } = parseLightsOffGrid([
    "##---",
    "#----",
    "--###",
    "---#-",
    "-----",
  ]);
  const readingBoard = getLightsOffReadingBoard(board.size);
  const views = [
    ["割合で見る人は、端で切れた十字の角", "ratio", null, [0]],
    ["数で見る人は、いちばん多く点いた内側のマス", "count", null, [13]],
    ["割合で見る人が押したばかりの角のほかは、内側のマス", "ratio", 0, [13]],
  ] as const;

  test.each(views)("%sを選ぶこと", (_, view, lastPressedCell, expected) => {
    const cells = listMostCrossLikeCells(
      readingBoard,
      flags,
      lastPressedCell,
      view,
    );

    expect(cells).toEqual(expected);
  });
});

describe("solveLightsOffAtGlance", () => {
  const cases = [
    [
      "離れた十字だけの明かりは、いつも消せる",
      ["------", "-#----", "------", "------", "----#-", "------"],
      "always",
    ],
    [
      "十字が重なって欠けた明かりは、選び方しだいで消せる",
      ["#-----", "------", "#-----", "-#----", "--#---", "----#-"],
      "sometimes",
    ],
    [
      "十字に見える所が外れの明かりは、決して消せない",
      ["#-----", "-#----", "#-#---", "------", "#-----", "------"],
      "never",
    ],
  ] as const;

  test.each(cases)("%sとすること", (_, rows, expected) => {
    const { board, flags } = parseLightsOffGrid(rows);
    const result = solveLightsOffAtGlance(
      getLightsOffReadingBoard(board.size),
      applyLightsOffPresses(
        board,
        flags.map(() => false),
        flags,
      ),
      flags.filter(Boolean).length,
    );

    expect(result).toBe(expected);
  });
});
