import {
  createInitialLightUpReading,
  fixLightUpBasicReading,
  isLightUpUndecided,
  type LightUpReadingState,
  normalizeLightUpReading,
} from "@/games/light-up/problem/generation/basic-reading";
import type { LightUpReadingBoard } from "@/games/light-up/problem/generation/reading-board";
import {
  type ProblemRandom,
  pickProblemValue,
  shuffleProblemValues,
} from "@/games/problem-seed";

/**
 * 素朴な解き方で1問を解かせた結果。
 * - `moveCount`: 置く・外す（仮置き・戻す）の合計。
 * - `undoCount`: 行き詰まって外した（戻した）回数。
 * - `solvedFirstTry`: 一度も戻さずに解けたか。
 */
export type LightUpNaivePlayResult = {
  solved: boolean;
  moveCount: number;
  undoCount: number;
  solvedFirstTry: boolean;
};

/**
 * 置く場所の選び方。
 * - `random`: 打てる手から無作為。
 * - `greedy`: まだ照らされていないマスを最も多く照らす手（同点は無作為）。
 */
export type LightUpPlacementPolicy = "random" | "greedy";

/**
 * 1手ずつ置いて、行き詰まったら待ったで直前の電球を外す。
 * プレイ画面で見える手だけを打つ: まだ照らされていないマスに置き、ちょうどか多すぎの数字の隣には置かない。
 * 行き詰まり = 打てる手が無いのに解けていない。手数の上限は `moveBudget`。
 */
export function playLightUpByPlacing(
  board: LightUpReadingBoard,
  policy: LightUpPlacementPolicy,
  random: ProblemRandom,
  moveBudget: number,
): LightUpNaivePlayResult {
  type Frame = { bulbs: Uint8Array; lit: Uint8Array; rest: number[] };

  function countLitBy(cellIndex: number, lit: Uint8Array): number {
    return (board.sights[cellIndex] ?? []).filter((seen) => lit[seen] === 0)
      .length;
  }

  function listMoves(bulbs: Uint8Array, lit: Uint8Array): number[] {
    const allowed = Uint8Array.from(lit, (isLit, cellIndex) =>
      isLit === 0 && bulbs[cellIndex] === 0 ? 1 : 0,
    );
    for (const { neighbors, count } of board.clues) {
      const bulbCount = neighbors.filter(
        (neighbor) => bulbs[neighbor] === 1,
      ).length;
      if (bulbCount >= count) {
        for (const neighbor of neighbors) {
          allowed[neighbor] = 0;
        }
      }
    }
    const moves = shuffleProblemValues(
      Array.from(allowed.keys()).filter((cellIndex) => allowed[cellIndex]),
      random,
    );
    if (policy === "greedy") {
      moves.sort(
        (left, right) => countLitBy(right, lit) - countLitBy(left, lit),
      );
    }
    return moves;
  }

  function isSolved(bulbs: Uint8Array, lit: Uint8Array): boolean {
    return (
      lit.every((isLit) => isLit === 1) &&
      board.clues.every(
        ({ neighbors, count }) =>
          neighbors.filter((neighbor) => bulbs[neighbor] === 1).length ===
          count,
      )
    );
  }

  let moveCount = 0;
  let undoCount = 0;
  const empty = new Uint8Array(board.cellCount);
  const stack: Frame[] = [
    { bulbs: empty, lit: empty, rest: listMoves(empty, empty) },
  ];
  while (true) {
    const frame = stack.at(-1);
    if (!frame) {
      return { solved: false, moveCount, undoCount, solvedFirstTry: false };
    }
    if (isSolved(frame.bulbs, frame.lit)) {
      return {
        solved: true,
        moveCount,
        undoCount,
        solvedFirstTry: undoCount === 0,
      };
    }
    if (moveCount >= moveBudget) {
      return { solved: false, moveCount, undoCount, solvedFirstTry: false };
    }
    const move = frame.rest.shift();
    if (move === undefined) {
      stack.pop();
      if (stack.length === 0) {
        return { solved: false, moveCount, undoCount, solvedFirstTry: false };
      }
      moveCount += 1;
      undoCount += 1;
      continue;
    }
    const bulbs = frame.bulbs.slice();
    bulbs[move] = 1;
    const lit = frame.lit.slice();
    for (const seen of board.sights[move] ?? []) {
      lit[seen] = 1;
    }
    moveCount += 1;
    stack.push({ bulbs, lit, rest: listMoves(bulbs, lit) });
  }
}

/**
 * 基本の読み＋当てずっぽうの仮置き: 基本の読みで止まるまで進め、止まったら未定のマスに無作為に電球を仮に置く。
 * 基本の読みで矛盾が見えたら、最後の仮置きまで戻してそのマスを置かないと決める。先読みをしない遊び方。
 * 手数の上限は「仮置き・戻す」の合計で `moveBudget`。
 */
export function playLightUpByGuessing(
  board: LightUpReadingBoard,
  random: ProblemRandom,
  moveBudget: number,
): LightUpNaivePlayResult {
  type Guess = { before: LightUpReadingState; cellIndex: number };
  const stack: Guess[] = [];
  let guessCount = 0;
  let undoCount = 0;
  function result(solved: boolean): LightUpNaivePlayResult {
    return {
      solved,
      moveCount: guessCount + undoCount,
      undoCount,
      solvedFirstTry: solved && undoCount === 0,
    };
  }

  /** 最後の仮置きまで戻し、そのマスを置かないと決めた局面。戻す仮置きが無ければ `null`。 */
  function backtrack(): LightUpReadingState | null {
    for (let guess = stack.pop(); guess; guess = stack.pop()) {
      undoCount += 1;
      const blocked = guess.before.blocked.slice();
      blocked[guess.cellIndex] = 1;
      const restored = normalizeLightUpReading(
        board,
        guess.before.bulbs,
        blocked,
      );
      if (restored) {
        return restored;
      }
    }
    return null;
  }

  let state = createInitialLightUpReading(board);
  while (state) {
    const fixpoint = fixLightUpBasicReading(board, state);
    if (!fixpoint) {
      state = backtrack();
      continue;
    }
    const { state: fixed } = fixpoint;
    const undecided = Array.from(fixed.bulbs.keys()).filter((cellIndex) =>
      isLightUpUndecided(fixed, cellIndex),
    );
    if (undecided.length === 0) {
      return result(true);
    }
    if (guessCount + undoCount >= moveBudget) {
      return result(false);
    }
    const cellIndex = pickProblemValue(undecided, random);
    stack.push({ before: fixed, cellIndex });
    guessCount += 1;
    const bulbs = fixed.bulbs.slice();
    bulbs[cellIndex] = 1;
    state = normalizeLightUpReading(board, bulbs, fixed.blocked) ?? backtrack();
  }
  return result(false);
}
