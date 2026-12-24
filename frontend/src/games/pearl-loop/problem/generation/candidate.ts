import type {
  CandidateConditions,
  PearlRemovalCheck,
} from "@/games/pearl-loop/problem/generation/candidate-stream";
import {
  countEdges,
  type EdgeSet,
} from "@/games/pearl-loop/problem/generation/edge-set";
import {
  type KnownReadings,
  noviceReadings,
  provesUniqueSolution,
  type ReadingOptions,
} from "@/games/pearl-loop/problem/generation/human-solver";
import {
  growLoopInterior,
  type LoopInterior,
  placeEveryPearl,
  reachesEverySide,
  settleLoop,
  traceLoopAround,
} from "@/games/pearl-loop/problem/generation/loop-shape";
import { createReadingBoard } from "@/games/pearl-loop/problem/generation/reading-board";
import { roundHalfToEven } from "@/games/pearl-loop/problem/generation/rounding";
import { MAXIMUM_REASONED_DEPTH } from "@/games/pearl-loop/problem/reasoned-depth";
import type {
  PearlLoopBoard,
  PearlLoopPearl,
} from "@/games/pearl-loop/puzzle/board";
import { type ProblemRandom, shuffleProblemValues } from "@/games/problem-seed";

const MAXIMUM_SETTLING_STEP_COUNT = 1_500;

/** 白と黒の決まりの両方を使うよう、どちらの真珠もこの数は残す。 */
const MINIMUM_PEARL_COUNT_PER_COLOR = 2;

const removalReadings = {
  basic: { known: [], options: {} },
  loop: { known: ["loop"], options: {} },
  pair: { known: ["pair"], options: {} },
  "loop-and-pair": { known: noviceReadings, options: {} },
  "pearl-lookahead": {
    known: noviceReadings,
    options: { lookaheadDepth: 2, seesLoopAhead: false },
  },
  "deep-lookahead": {
    known: noviceReadings,
    options: { lookaheadDepth: MAXIMUM_REASONED_DEPTH },
  },
} as const satisfies Record<
  PearlRemovalCheck,
  { known: KnownReadings; options: ReadingOptions }
>;

export type CandidateRejection =
  | "unsettled-loop"
  | "loop-away-from-side"
  | "missing-pearl-color"
  | "unreadable-with-every-pearl";

export type Candidate =
  | {
      status: "generated";
      board: PearlLoopBoard;
      solution: EdgeSet;
      interior: LoopInterior;
      /** 輪を組み替えた回数。 */
      settlingStepCount: number;
    }
  | { status: "rejected"; reason: CandidateRejection };

function countPearls(
  pearls: PearlLoopBoard["pearls"],
  color: PearlLoopPearl,
): number {
  return pearls.filter((pearl) => pearl === color).length;
}

/** 無作為の順に真珠を1つずつ外し、`canRead` が真のままのときだけ外したままにする。 */
function removePearls(
  board: PearlLoopBoard,
  keptCount: number,
  canRead: (board: PearlLoopBoard) => boolean,
  random: ProblemRandom,
): PearlLoopBoard {
  const pearls = [...board.pearls];
  const order = shuffleProblemValues(
    [...pearls.keys()].filter((cell) => pearls[cell] !== null),
    random,
  );
  let pearlCount = order.length;
  for (const cell of order) {
    if (pearlCount <= keptCount) {
      break;
    }
    const pearl = pearls[cell]!;
    if (countPearls(pearls, pearl) <= MINIMUM_PEARL_COUNT_PER_COLOR) {
      continue;
    }
    pearls[cell] = null;
    if (canRead({ ...board, pearls })) {
      pearlCount -= 1;
    } else {
      pearls[cell] = pearl;
    }
  }
  return { ...board, pearls };
}

/** 輪を先に決め、答えが1つに決まるまで組み替えてから、`check` の読みで解けるあいだ真珠を外す。 */
export function createCandidate(
  { grid, insideShare, check, keptPearlRatio }: CandidateConditions,
  random: ProblemRandom,
): Candidate {
  const settled = settleLoop(
    grid,
    growLoopInterior(grid, insideShare, random),
    noviceReadings,
    MAXIMUM_SETTLING_STEP_COUNT,
    random,
  );
  if (settled === null) {
    return { status: "rejected", reason: "unsettled-loop" };
  }
  const { interior, stepCount } = settled;
  const solution = traceLoopAround(grid, interior);
  if (!reachesEverySide(grid, solution)) {
    return { status: "rejected", reason: "loop-away-from-side" };
  }
  const fullBoard = placeEveryPearl(grid, solution);
  const hasBothColors = (["white", "black"] as const).every(
    (color) =>
      countPearls(fullBoard.pearls, color) >= MINIMUM_PEARL_COUNT_PER_COLOR,
  );
  if (!hasBothColors) {
    return { status: "rejected", reason: "missing-pearl-color" };
  }

  const { known, options } = removalReadings[check];
  function canRead(board: PearlLoopBoard): boolean {
    return provesUniqueSolution(createReadingBoard(board), known, options);
  }
  if (!canRead(fullBoard)) {
    return { status: "rejected", reason: "unreadable-with-every-pearl" };
  }
  return {
    status: "generated",
    board: removePearls(
      fullBoard,
      roundHalfToEven(keptPearlRatio * countEdges(solution)),
      canRead,
      random,
    ),
    solution,
    interior,
    settlingStepCount: stepCount,
  };
}
