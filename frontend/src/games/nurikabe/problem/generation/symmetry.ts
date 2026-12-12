import type { NurikabeProblem } from "@/games/nurikabe/problem/problem";
import { formatNurikabeClueRows } from "@/games/nurikabe/puzzle/board";

type ClueRows = (number | null)[][];

/** 数字を1つ別のマスへ動かした問題は、数字の置き方が2マス違う。 */
export const NURIKABE_NEAR_CLUE_DIFFERENCE = 2;

function toRows({ width, height, clues }: NurikabeProblem): ClueRows {
  return Array.from({ length: height }, (_, row) =>
    clues.slice(row * width, (row + 1) * width),
  );
}

function rotateClockwise(rows: ClueRows): ClueRows {
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  return Array.from({ length: width }, (_, row) =>
    Array.from(
      { length: height },
      (_, column) => rows[height - 1 - column]![row]!,
    ),
  );
}

function mirror(rows: ClueRows): ClueRows {
  return rows.map((row) => [...row].reverse());
}

function listSymmetricRows(problem: NurikabeProblem): ClueRows[] {
  const variants: ClueRows[] = [];
  let rows = toRows(problem);
  for (let turn = 0; turn < 4; turn += 1) {
    variants.push(rows, mirror(rows));
    rows = rotateClockwise(rows);
  }
  return variants;
}

function formatRows(rows: ClueRows): string {
  return formatNurikabeClueRows({
    width: rows[0]?.length ?? 0,
    height: rows.length,
    clues: rows.flat(),
  }).join("/");
}

export function getNurikabeSymmetryKey(problem: NurikabeProblem): string {
  return listSymmetricRows(problem).map(formatRows).sort()[0]!;
}

export function listNurikabeSymmetricClues(
  problem: NurikabeProblem,
): (number | null)[][] {
  return listSymmetricRows(problem)
    .filter(
      (rows) =>
        rows.length === problem.height && rows[0]?.length === problem.width,
    )
    .map((rows) => rows.flat());
}

export function countNurikabeClueDifference(
  left: readonly (number | null)[],
  right: readonly (number | null)[],
): number {
  let difference = 0;
  for (let cell = 0; cell < left.length; cell += 1) {
    if ((left[cell] ?? null) !== (right[cell] ?? null)) difference += 1;
  }
  return difference;
}

/** 違うマスが上限以下なら、上限より1つ多く分けた組のどれかは丸ごと同じになる。 */
const NEAR_INDEX_PART_COUNT = NURIKABE_NEAR_CLUE_DIFFERENCE + 1;

function describePart(clues: readonly (number | null)[], part: number): string {
  let text = "";
  for (let cell = part; cell < clues.length; cell += NEAR_INDEX_PART_COUNT) {
    text += `${clues[cell] ?? "."},`;
  }
  return text;
}

export function createNurikabeNearProblemIndex(): {
  hasNear: (problem: NurikabeProblem) => boolean;
  add: (problem: NurikabeProblem) => void;
} {
  const buckets = new Map<string, (number | null)[][]>();
  function keyOf(
    problem: NurikabeProblem,
    part: number,
    clues: readonly (number | null)[],
  ) {
    return `${problem.width}x${problem.height}:${part}:${describePart(clues, part)}`;
  }
  return {
    hasNear(problem) {
      for (let part = 0; part < NEAR_INDEX_PART_COUNT; part += 1) {
        const bucket = buckets.get(keyOf(problem, part, problem.clues)) ?? [];
        if (
          bucket.some(
            (clues) =>
              countNurikabeClueDifference(problem.clues, clues) <=
              NURIKABE_NEAR_CLUE_DIFFERENCE,
          )
        ) {
          return true;
        }
      }
      return false;
    },
    add(problem) {
      for (const clues of listNurikabeSymmetricClues(problem)) {
        for (let part = 0; part < NEAR_INDEX_PART_COUNT; part += 1) {
          const key = keyOf(problem, part, clues);
          const bucket = buckets.get(key);
          if (bucket) {
            bucket.push(clues);
          } else {
            buckets.set(key, [clues]);
          }
        }
      }
    },
  };
}
