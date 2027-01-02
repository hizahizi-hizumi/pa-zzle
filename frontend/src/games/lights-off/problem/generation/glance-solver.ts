import type { LightsOffReadingBoard } from "@/games/lights-off/problem/generation/reading-board";
import type { LightsOffCellFlags } from "@/games/lights-off/puzzle/board";
import { areAllLightsOff } from "@/games/lights-off/puzzle/rules";
import { pressLightsOffCell } from "@/games/lights-off/puzzle/transitions";

/** 読まずに、見た目だけで押す人が、最短の手数でいつも消せる・消せることがある・決して消せない。 */
export type LightsOffGlanceResult = "always" | "sometimes" | "never";

/** 十字らしさの見方。`"ratio"` は盤の端で欠けた十字を十字とみなす人、`"count"` は点いている数だけを見る人。 */
export const lightsOffCrossViews = ["ratio", "count"] as const;

export type LightsOffCrossView = (typeof lightsOffCrossViews)[number];

/** 自分と上下左右のうち、点いている割合か数がいちばん多いマス。押したばかりのマスは選ばない。 */
export function listMostCrossLikeCells(
  { crosses }: LightsOffReadingBoard,
  lights: LightsOffCellFlags,
  lastPressedCell: number | null,
  view: LightsOffCrossView,
): number[] {
  const scores = crosses.map((cross, cellIndex) => {
    if (cellIndex === lastPressedCell || cross.length === 0) {
      return 0;
    }
    const litCount = cross.filter((other) => lights[other]).length;
    return view === "ratio" ? litCount / cross.length : litCount;
  });
  const highestScore = Math.max(...scores);
  return scores.flatMap((score, cellIndex) =>
    score === highestScore ? [cellIndex] : [],
  );
}

function followView(
  board: LightsOffReadingBoard,
  initialLights: LightsOffCellFlags,
  minimumPressCount: number,
  view: LightsOffCrossView,
): LightsOffGlanceResult {
  type State = { lights: LightsOffCellFlags; lastPressedCell: number | null };

  let states: State[] = [{ lights: initialLights, lastPressedCell: null }];
  let hasCleared = false;
  for (let pressCount = 1; pressCount <= minimumPressCount; pressCount += 1) {
    const nextStates = new Map<string, State>();
    for (const { lights, lastPressedCell } of states) {
      for (const cellIndex of listMostCrossLikeCells(
        board,
        lights,
        lastPressedCell,
        view,
      )) {
        const nextLights = pressLightsOffCell(board, lights, cellIndex);
        if (areAllLightsOff(nextLights)) {
          hasCleared = true;
        } else {
          nextStates.set(`${cellIndex}:${nextLights.map(Number).join("")}`, {
            lights: nextLights,
            lastPressedCell: cellIndex,
          });
        }
      }
    }
    states = [...nextStates.values()];
  }
  if (!hasCleared) {
    return "never";
  }
  return states.length === 0 ? "always" : "sometimes";
}

/** 同じだけ十字らしいマスのどれを選ぶかと、見方の違いをまとめた結果。見方によって違えば `sometimes`。 */
export function solveLightsOffAtGlance(
  board: LightsOffReadingBoard,
  initialLights: LightsOffCellFlags,
  minimumPressCount: number,
): LightsOffGlanceResult {
  const [ratioResult, countResult] = lightsOffCrossViews.map((view) =>
    followView(board, initialLights, minimumPressCount, view),
  );
  return ratioResult === countResult ? ratioResult! : "sometimes";
}
