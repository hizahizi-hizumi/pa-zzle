import { hasEdge } from "@/games/pearl-loop/problem/generation/edge-set";
import {
  type KnownReadings,
  readThrough,
} from "@/games/pearl-loop/problem/generation/human-solver";
import type { ReadingBoard } from "@/games/pearl-loop/problem/generation/reading-board";
import {
  copyReadingState,
  countThreadsAt,
  createReadingState,
  decideEdge,
  isDecided,
  type ReadingState,
} from "@/games/pearl-loop/problem/generation/reading-state";
import { type ProblemRandom, pickProblemValue } from "@/games/problem-seed";

export type NaivePlay = { solved: boolean; undoCount: number };

function listOwnEdges({ geometry }: ReadingBoard, cell: number): number[] {
  return [...geometry.cellEdges.subarray(cell * 4, cell * 4 + 4)].filter(
    (edge) => edge >= 0,
  );
}

function listThreadEndCells({ board, threads }: ReadingState): number[] {
  return [...board.cells.keys()].filter(
    (cell) => countThreadsAt(board, threads, cell) === 1,
  );
}

/** 読まずに、赤くならない糸だけを無作為に引き続ける。引ける糸が無くなるか、`maximumThreadCount` 本で終える。 */
export function playByDrawing(
  board: ReadingBoard,
  maximumThreadCount: number,
  random: ProblemRandom,
): NaivePlay {
  let state = createReadingState(board);
  for (let count = 0; count < maximumThreadCount; count += 1) {
    const ends = listThreadEndCells(state);
    const nextStates: ReadingState[] = [];
    for (const cell of ends.length > 0 ? ends : board.pearlCells) {
      for (const edge of listOwnEdges(board, cell)) {
        if (hasEdge(state.threads, edge)) {
          continue;
        }
        const next = copyReadingState(state);
        const outcome = decideEdge(next, edge, true);
        if (outcome === "solved") {
          return { solved: true, undoCount: 0 };
        }
        if (outcome === "open" && next.passages.every((left) => left !== 0)) {
          nextStates.push(next);
        }
      }
    }
    if (nextStates.length === 0) {
      break;
    }
    state = pickProblemValue(nextStates, random);
  }
  return { solved: false, undoCount: 0 };
}

/**
 * `known` の読みで進め、止まったら糸の端か真珠のそばの1本を無作為に引いてみる。行き詰まったら戻して×にする。
 * 行き詰まりを見落とさず、戻す所も忘れないので、人より強い。`maximumUndoCount` 回戻したら諦める。
 */
export function playByGuessing(
  board: ReadingBoard,
  known: KnownReadings,
  maximumUndoCount: number,
  random: ProblemRandom,
): NaivePlay {
  const guesses: { state: ReadingState; edge: number }[] = [];
  let state = createReadingState(board);
  for (let undoCount = 0; ; ) {
    const outcome = readThrough(state, known);
    if (outcome === "solved") {
      return { solved: true, undoCount };
    }
    let isStuck = outcome === "contradiction";
    if (!isStuck) {
      const saved = copyReadingState(state);
      const candidates = [...board.cells.keys()]
        .filter((cell) => {
          const threadCount = countThreadsAt(board, saved.threads, cell);
          return (
            threadCount === 1 ||
            (threadCount === 0 && board.pearls[cell] !== null)
          );
        })
        .flatMap((cell) => listOwnEdges(board, cell))
        .filter((edge) => !isDecided(saved, edge));
      const edge = pickProblemValue(
        candidates.length > 0
          ? candidates
          : [...Array(board.geometry.edgeCount).keys()].filter(
              (undecided) => !isDecided(saved, undecided),
            ),
        random,
      );
      guesses.push({ state: saved, edge });
      const guessed = decideEdge(state, edge, true);
      if (guessed === "solved") {
        return { solved: true, undoCount };
      }
      isStuck = guessed === "contradiction";
    }
    if (!isStuck) {
      continue;
    }
    undoCount += 1;
    const lastGuess = guesses.pop();
    if (lastGuess === undefined || undoCount >= maximumUndoCount) {
      return { solved: false, undoCount };
    }
    state = lastGuess.state;
    decideEdge(state, lastGuess.edge, false);
  }
}
