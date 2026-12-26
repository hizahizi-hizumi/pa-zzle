import type { ProblemRandom } from "@/games/problem-seed";
import { pickProblemValue } from "@/games/problem-seed";
import {
  type CellSet,
  countCells,
  hasSingleCell,
  listCells,
} from "@/games/tents/problem/generation/cell-set";
import {
  hasVisibleDeadEnd,
  readBasics,
  readPairing,
  surroundTentsWithGrass,
} from "@/games/tents/problem/generation/human-solver";
import { findTentsPairing } from "@/games/tents/problem/generation/pairing";
import {
  createInitialReadingState,
  getCellsAt,
  getUndecidedCells,
  type TentsReadingBoard,
  type TentsReadingState,
} from "@/games/tents/problem/generation/reading-board";

/**
 * 素朴な解き方。どれも、赤くなる所には張らず、行き詰まったら最後に仮に張ったテントを外して張らない印にする。
 * - `random`: 張れる所から無作為に張る。
 * - `fewest-spots`: 張れる所がいちばん少ない、隣にテントの無い木のそばに張る。
 * - `basics-then-guess`: 基本の読みを進め、止まったら無作為に張る。
 * - `pairing-then-guess`: 基本と組の読みを進め、止まったら無作為に張る。
 */
export const tentsNaivePolicies = [
  "random",
  "fewest-spots",
  "basics-then-guess",
  "pairing-then-guess",
] as const;

export type TentsNaivePolicy = (typeof tentsNaivePolicies)[number];

/** 盤面が見せる知らせのうち、行き詰まりの気づき方を変えるもの。 */
export type TentsNaiveAids = {
  /** 1本の木にしか接しないテントが、同じ木に2つ以上あると赤くなる。 */
  marksSameTree: boolean;
};

export type TentsNaivePlay = {
  solved: boolean;
  guessCount: number;
  undoCount: number;
};

function hasSameTreeTents(
  { adjacentCells, trees }: TentsReadingBoard,
  tents: CellSet,
): boolean {
  const onlyTrees = listCells(tents)
    .map((tent) => getCellsAt(adjacentCells, tent) & trees)
    .filter(hasSingleCell);
  return new Set(onlyTrees).size < onlyTrees.length;
}

function growGrassInFullLines(
  { lines, lineTentCounts }: TentsReadingBoard,
  { tents, grass }: TentsReadingState,
): TentsReadingState {
  return {
    tents,
    grass: lines.reduce(
      (cells, line, index) =>
        countCells(line & tents) === lineTentCounts[index]
          ? cells | (line & ~tents)
          : cells,
      grass,
    ),
  };
}

/** 見て分かる所を進める。行き詰まりが見えたら `null`。 */
function settle(
  board: TentsReadingBoard,
  start: TentsReadingState,
  policy: TentsNaivePolicy,
  { marksSameTree }: TentsNaiveAids,
): TentsReadingState | null {
  let state = start;
  while (true) {
    const surrounded = surroundTentsWithGrass(board, state);
    if (!surrounded) {
      return null;
    }
    state = growGrassInFullLines(board, surrounded);
    if (
      hasVisibleDeadEnd(board, state) ||
      (marksSameTree && hasSameTreeTents(board, state.tents))
    ) {
      return null;
    }
    if (policy === "random" || policy === "fewest-spots") {
      return state;
    }
    const basics = readBasics(board, state);
    const usesPairing =
      policy === "pairing-then-guess" &&
      basics !== null &&
      (basics.tents | basics.grass) === 0n;
    const read = usesPairing ? readPairing(board, state) : basics;
    if (!read) {
      return null;
    }
    if ((read.tents | read.grass) === 0n) {
      return state;
    }
    state = {
      tents: state.tents | read.tents,
      grass: state.grass | read.grass,
    };
  }
}

function listGuessSpots(
  board: TentsReadingBoard,
  state: TentsReadingState,
  policy: TentsNaivePolicy,
  random: ProblemRandom,
): number[] {
  const undecided = getUndecidedCells(board, state);
  if (policy === "fewest-spots") {
    const spotsByTree = board.treeIndices
      .map((tree) => getCellsAt(board.adjacentCells, tree))
      .filter((adjacent) => (adjacent & state.tents) === 0n)
      .map((adjacent) => listCells(adjacent & undecided))
      .filter((spots) => spots.length > 0);
    if (spotsByTree.length > 0) {
      const fewest = Math.min(...spotsByTree.map((spots) => spots.length));
      return pickProblemValue(
        spotsByTree.filter((spots) => spots.length === fewest),
        random,
      );
    }
  }
  return listCells(undecided);
}

/** 張った数が `guessLimit` に達したら、解けなかったとする。 */
export function playTentsNaively(
  board: TentsReadingBoard,
  policy: TentsNaivePolicy,
  aids: TentsNaiveAids,
  random: ProblemRandom,
  guessLimit: number,
): TentsNaivePlay {
  const guesses: { state: TentsReadingState; cell: CellSet }[] = [];
  let state = createInitialReadingState(board);
  let guessCount = 0;
  let undoCount = 0;

  while (true) {
    const settled = settle(board, state, policy, aids);
    const complete =
      settled !== null && getUndecidedCells(board, settled) === 0n;
    if (complete && findTentsPairing(board, settled)) {
      return { solved: true, guessCount, undoCount };
    }
    if (!settled || complete) {
      const last = guesses.pop();
      if (!last) {
        return { solved: false, guessCount, undoCount };
      }
      state = {
        tents: last.state.tents,
        grass: last.state.grass | last.cell,
      };
      undoCount += 1;
      continue;
    }
    if (guessCount >= guessLimit) {
      return { solved: false, guessCount, undoCount };
    }
    const spot = pickProblemValue(
      listGuessSpots(board, settled, policy, random),
      random,
    );
    const cell = getCellsAt(board.cells, spot);
    guesses.push({ state: settled, cell });
    state = { tents: settled.tents | cell, grass: settled.grass };
    guessCount += 1;
  }
}
