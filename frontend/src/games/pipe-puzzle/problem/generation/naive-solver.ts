import {
  DIRECTION_COUNT,
  isSettled,
  listOpeningsInSet,
  listOrientations,
  type OpeningMask,
  oppositeDirections,
} from "@/games/pipe-puzzle/problem/generation/opening-masks";
import {
  getPipePuzzleReadingGrid,
  NO_NEIGHBOR,
  type PipePuzzleReadingGrid,
} from "@/games/pipe-puzzle/problem/generation/reading-grid";
import {
  createPipePuzzleReadingState,
  type PipePuzzleReadingState,
  readEdgesAndNeighbors,
  readWithoutTrial,
} from "@/games/pipe-puzzle/problem/generation/reading-state";
import { PipePuzzleTrialReader } from "@/games/pipe-puzzle/problem/generation/trial-reading";
import {
  getPipePuzzleSourceCell,
  type PipePuzzleBoard,
} from "@/games/pipe-puzzle/puzzle/board";
import { type ProblemRandom, pickProblemValue } from "@/games/problem-seed";

/** 素朴な解き方が見るもの。今の向きと、水がどこまで届いているかだけで、向きの正誤は見えない。 */
type NaivePlay = {
  board: PipePuzzleBoard;
  answer: readonly OpeningMask[];
  random: ProblemRandom;
};

const directionIndexes = Array.from(
  { length: DIRECTION_COUNT },
  (_, direction) => direction,
);

function hasOpening(openings: OpeningMask, direction: number): boolean {
  return ((openings >> direction) & 1) === 1;
}

function turnOpenings(openings: OpeningMask, turnCount = 1): OpeningMask {
  let turned = openings;
  for (let count = 0; count < turnCount; count += 1) {
    turned =
      ((turned << 1) | (turned >> (DIRECTION_COUNT - 1))) &
      ((1 << DIRECTION_COUNT) - 1);
  }
  return turned;
}

function countTurnsBetween(from: OpeningMask, to: OpeningMask): number {
  let turnCount = 0;
  while (turnOpenings(from, turnCount) !== to) {
    turnCount += 1;
  }
  return turnCount;
}

function shuffleFaces({ answer, random }: NaivePlay): OpeningMask[] {
  return answer.map((openings) =>
    turnOpenings(openings, Math.floor(random() * DIRECTION_COUNT)),
  );
}

function getNeighbor(
  { neighbors }: PipePuzzleReadingGrid,
  cell: number,
  direction: number,
): number {
  return neighbors[cell * DIRECTION_COUNT + direction]!;
}

function listWetCells(
  grid: PipePuzzleReadingGrid,
  faces: readonly OpeningMask[],
  source: number,
): ReadonlySet<number> {
  const wet = new Set([source]);
  // 回している間に足したマスも、続けて回る。
  for (const cell of wet) {
    for (const direction of directionIndexes) {
      const neighbor = getNeighbor(grid, cell, direction);
      if (
        hasOpening(faces[cell]!, direction) &&
        neighbor !== NO_NEIGHBOR &&
        hasOpening(faces[neighbor]!, oppositeDirections[direction]!)
      ) {
        wet.add(neighbor);
      }
    }
  }
  return wet;
}

const WIDENING_TURN_LIMIT_RATIO = 3;

/**
 * 何も読まず、回す回数あたりで水がいちばん広がる回し方を選び続ける。広がる回し方が無ければ、水の隣を適当に回す。
 * 必要な回数の `WIDENING_TURN_LIMIT_RATIO` 倍で打ち切り、解けたかを返す。
 */
export function playPipePuzzleByWideningWater(play: NaivePlay): boolean {
  const { board, answer, random } = play;
  const grid = getPipePuzzleReadingGrid(board);
  const source = getPipePuzzleSourceCell(board);
  const faces = shuffleFaces(play);
  const requiredCount = faces.reduce(
    (total, face, cell) => total + countTurnsBetween(face, answer[cell]!),
    0,
  );
  let turnCount = 0;
  let wet = listWetCells(grid, faces, source);
  while (
    wet.size < grid.cellCount &&
    turnCount < requiredCount * WIDENING_TURN_LIMIT_RATIO
  ) {
    const nearCells = new Set(wet);
    for (const cell of wet) {
      for (const direction of directionIndexes) {
        const neighbor = getNeighbor(grid, cell, direction);
        if (neighbor !== NO_NEIGHBOR) {
          nearCells.add(neighbor);
        }
      }
    }
    let best = { gain: 0, tieBreaker: 0, cell: -1, turns: 0 };
    for (const cell of nearCells) {
      const face = faces[cell]!;
      const orientationCount = listOrientations(board.pipes[cell]!).length;
      for (let turns = 1; turns < orientationCount; turns += 1) {
        faces[cell] = turnOpenings(face, turns);
        const gain =
          (listWetCells(grid, faces, source).size - wet.size) / turns;
        const tieBreaker = random();
        if (
          gain > best.gain ||
          (gain > 0 && gain === best.gain && tieBreaker > best.tieBreaker)
        ) {
          best = { gain, tieBreaker, cell, turns };
        }
      }
      faces[cell] = face;
    }
    const { cell, turns } =
      best.gain > 0
        ? best
        : {
            cell: pickProblemValue([...nearCells], random),
            turns: 1 + Math.floor(random() * (DIRECTION_COUNT - 1)),
          };
    faces[cell] = turnOpenings(faces[cell]!, turns);
    turnCount += turns;
    wet = listWetCells(grid, faces, source);
  }
  return wet.size === grid.cellCount;
}

const CHASING_TURNS_PER_CELL_LIMIT = 30;

/**
 * 先に読める所を合わせ、残りは水の先のパイプを、水を受けて隣と食い違わない向きで止める。合わなくなったら1つ前へ戻る。
 * 返すのは、必要な回数を超えて同じ向きへ戻るまで回した回数の合計。盤のマスの数の
 * `CHASING_TURNS_PER_CELL_LIMIT` 倍まで回しても解けなければ `null`。
 */
export function playPipePuzzleByChasingWater(
  play: NaivePlay,
  readsShapes: boolean,
): number | null {
  const { board, answer, random } = play;
  const grid = getPipePuzzleReadingGrid(board);
  const state = createPipePuzzleReadingState(board);
  const progress = { stepCount: 0, settledCount: 0 };
  if (readsShapes) {
    readWithoutTrial(state, progress);
  } else {
    readEdgesAndNeighbors(state, progress);
  }
  const faces = shuffleFaces(play);
  const requiredCounts = faces.map((face, cell) =>
    countTurnsBetween(face, answer[cell]!),
  );
  const turnCounts = faces.map(() => 0);
  /** 止めたパイプの向き。まだ止めていなければ 0。 */
  const placed = faces.map(() => 0);
  const source = Math.floor(random() * grid.cellCount);
  let totalTurnCount = 0;

  function place(cell: number, openings: OpeningMask): void {
    const turns = countTurnsBetween(faces[cell]!, openings);
    faces[cell] = openings;
    turnCounts[cell] = turnCounts[cell]! + turns;
    totalTurnCount += turns;
    placed[cell] = openings;
  }

  function fitsNeighbors(cell: number, openings: OpeningMask): boolean {
    return directionIndexes.every((direction) => {
      const neighbor = getNeighbor(grid, cell, direction);
      if (neighbor === NO_NEIGHBOR) {
        return !hasOpening(openings, direction);
      }
      return (
        placed[neighbor] === 0 ||
        hasOpening(openings, direction) ===
          hasOpening(placed[neighbor]!, oppositeDirections[direction]!)
      );
    });
  }

  function listFittingOpenings(cell: number): OpeningMask[] {
    return listOrientations(board.pipes[cell]!)
      .map((_, turns) => turnOpenings(faces[cell]!, turns))
      .filter((openings) => fitsNeighbors(cell, openings));
  }

  function listWaterFront(): number[] {
    if (placed[source] === 0) {
      return [source];
    }
    const wet = new Set([source]);
    const front: number[] = [];
    for (const cell of wet) {
      for (const direction of directionIndexes) {
        if (!hasOpening(placed[cell]!, direction)) {
          continue;
        }
        const neighbor = getNeighbor(grid, cell, direction);
        if (placed[neighbor] === 0) {
          front.push(neighbor);
        } else {
          wet.add(neighbor);
        }
      }
    }
    return front;
  }

  function chooseFrom(front: readonly number[]) {
    const cell = pickProblemValue(front, random);
    return { cell, remaining: listFittingOpenings(cell) };
  }

  state.orientations.forEach((orientations, cell) => {
    if (isSettled(orientations)) {
      place(cell, answer[cell]!);
    }
  });
  const choices: { cell: number; remaining: OpeningMask[] }[] = [];
  while (totalTurnCount <= CHASING_TURNS_PER_CELL_LIMIT * grid.cellCount) {
    const front = listWaterFront();
    if (front.length === 0 && placed.every((openings) => openings !== 0)) {
      return turnCounts.reduce((total, turnCount, cell) => {
        const orientationCount = listOrientations(board.pipes[cell]!).length;
        const extra = Math.max(0, turnCount - requiredCounts[cell]!);
        return total + Math.floor(extra / orientationCount);
      }, 0);
    }
    let choice = front.length === 0 ? null : chooseFrom(front);
    while (
      (choice === null || choice.remaining.length === 0) &&
      choices.length > 0
    ) {
      if (choice !== null) {
        placed[choice.cell] = 0;
      }
      choice = choices.pop()!;
    }
    const openings = choice?.remaining.shift();
    if (choice === null || openings === undefined) {
      return null;
    }
    place(choice.cell, openings);
    choices.push(choice);
  }
  return null;
}

const GUESSING_UNDO_LIMIT = 60;
const SHORT_TRIAL_STEP_COUNT = 2;

/**
 * 決まる所を全部合わせ、止まったら水に近いパイプを1本、水が広がる向きから当てて進め、行き詰まったら戻す。
 * `readsShortTrials` なら、`SHORT_TRIAL_STEP_COUNT` 段先までの仮置きも読む。
 * - `undoCount`: 当てた向きを戻した回数。`GUESSING_UNDO_LIMIT` 回を超えたらやめる。
 * - `redirectedPipeCount`: 戻すたびに向け直すことになるパイプの数の合計。
 */
export function playPipePuzzleByGuessing(
  { board, random }: Pick<NaivePlay, "board" | "random">,
  readsShortTrials: boolean,
): { solved: boolean; undoCount: number; redirectedPipeCount: number } {
  const grid = getPipePuzzleReadingGrid(board);
  const source = getPipePuzzleSourceCell(board);
  const reader = new PipePuzzleTrialReader(grid);
  let undoCount = 0;
  let redirectedPipeCount = 0;

  function readOn(state: PipePuzzleReadingState): boolean {
    const progress = { stepCount: 0, settledCount: 0 };
    while (readWithoutTrial(state, progress) !== null) {
      const exclusions = readsShortTrials
        ? listUnsettledCells(state).flatMap((cell) =>
            listOpeningsInSet(state.orientations[cell]!)
              .filter(
                (openings) =>
                  reader.findConflict(
                    state,
                    cell,
                    openings,
                    SHORT_TRIAL_STEP_COUNT,
                  ) !== null,
              )
              .map((openings) => ({ cell, openings })),
          )
        : [];
      if (exclusions.length === 0) {
        return true;
      }
      for (const { cell, openings } of exclusions) {
        state.orientations[cell] = state.orientations[cell]! & ~(1 << openings);
        if (state.orientations[cell] === 0) {
          return false;
        }
      }
    }
    return false;
  }

  function listUnsettledCells(state: PipePuzzleReadingState): number[] {
    return grid.cells.filter((cell) => !isSettled(state.orientations[cell]!));
  }

  function listCellsNearWater(
    state: PipePuzzleReadingState,
    unsettled: readonly number[],
  ): readonly number[] {
    function isWet(cell: number): boolean {
      return state.groups[cell] === state.groups[source];
    }
    const wet = unsettled.filter(isWet);
    if (wet.length > 0) {
      return wet;
    }
    const beside = unsettled.filter((cell) =>
      directionIndexes.some((direction) => {
        const neighbor = getNeighbor(grid, cell, direction);
        return neighbor !== NO_NEIGHBOR && isWet(neighbor);
      }),
    );
    return beside.length > 0 ? beside : unsettled;
  }

  function countJoinedPipes(
    state: PipePuzzleReadingState,
    cell: number,
    openings: OpeningMask,
  ): number {
    const added = openings & ~state.openedMasks[cell]!;
    return directionIndexes
      .filter((direction) => hasOpening(added, direction))
      .reduce(
        (total, direction) =>
          total +
          state.groupSizes[state.groups[getNeighbor(grid, cell, direction)]!]!,
        0,
      );
  }

  function guessFrom(state: PipePuzzleReadingState): boolean {
    if (!readOn(state)) {
      return false;
    }
    const unsettled = listUnsettledCells(state);
    if (unsettled.length === 0) {
      return true;
    }
    const cell = pickProblemValue(listCellsNearWater(state, unsettled), random);
    const guesses = listOpeningsInSet(state.orientations[cell]!)
      .map((openings) => ({
        openings,
        joinedCount: countJoinedPipes(state, cell, openings),
        tieBreaker: random(),
      }))
      .sort(
        (left, right) =>
          right.joinedCount - left.joinedCount ||
          left.tieBreaker - right.tieBreaker,
      );
    for (const { openings } of guesses) {
      const next = state.clone();
      next.orientations[cell] = 1 << openings;
      if (guessFrom(next)) {
        return true;
      }
      undoCount += 1;
      redirectedPipeCount += unsettled.filter((other) =>
        isSettled(next.orientations[other]!),
      ).length;
      if (undoCount > GUESSING_UNDO_LIMIT) {
        return false;
      }
    }
    return false;
  }

  const solved = guessFrom(createPipePuzzleReadingState(board));
  return { solved, undoCount, redirectedPipeCount };
}
