import type { LightsOffDifficulty } from "@/games/lights-off/difficulty";
import type { LightsOffBoard } from "@/games/lights-off/puzzle/board";
import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";

const nonSquarePatterns: Partial<
  Record<LightsOffDifficulty, readonly (readonly string[])[]>
> = {
  "4": [
    // X
    [
      "--...--",
      "---.---",
      ".-----.",
      "..---..",
      ".-----.",
      "---.---",
      "--...--",
    ],
    // 五つ穴
    [
      "-------",
      "-.---.-",
      "-------",
      "---.---",
      "-------",
      "-.---.-",
      "-------",
    ],
    // 四つ穴
    ["------", "-.--.-", "------", "------", "-.--.-", "------"],
    // 辺の真ん中と中心が欠けた形
    [
      "---.---",
      "-------",
      "-------",
      ".--.--.",
      "-------",
      "-------",
      "---.---",
    ],
  ],
  "5": [
    // 角を落とした輪
    [".----.", "------", "--..--", "--..--", "------", ".----."],
    // 角を落とした四つ穴
    [
      ".-----.",
      "-------",
      "--.-.--",
      "-------",
      "--.-.--",
      "-------",
      ".-----.",
    ],
    // ひし形
    [
      "...-...",
      "..---..",
      ".-----.",
      "-------",
      ".-----.",
      "..---..",
      "...-...",
    ],
  ],
};

/** 四角い盤だけのレベルでは空。 */
export function listLightsOffNonSquareBoards(
  difficulty: LightsOffDifficulty,
): LightsOffBoard[] {
  return (nonSquarePatterns[difficulty] ?? []).map(
    (rows) => parseLightsOffGrid(rows).board,
  );
}
