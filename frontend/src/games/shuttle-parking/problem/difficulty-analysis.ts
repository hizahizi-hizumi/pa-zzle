import type { ShuttleParkingProblem } from "@/games/shuttle-parking/problem/problem";
import { SHUTTLE_PARKING_STATE_LIMIT } from "@/games/shuttle-parking/puzzle/clearability";
import {
  type SearchState,
  StateGame,
} from "@/games/shuttle-parking/puzzle/state-game";

/** 出す車そのものを1手目と数える。 */
const LOOK_AHEAD_MOVES = 3;

/** 問題を最初から遊んだときに手詰まりになる割合（0〜1）。 */
export type ShuttleParkingDifficultyFeatures = {
  randomStuckRate: number;
  /** 先頭の乗客と同じ色の車から選び、無ければどれからでも選ぶ。 */
  naturalStuckRate: number;
  /** `LOOK_AHEAD_MOVES` 手のうちに必ず手詰まりになる車を除いてから、自然な手を選ぶ。 */
  lookAheadStuckRate: number;
};

export type ShuttleParkingDifficultyAnalysis =
  | { status: "analyzed"; features: ShuttleParkingDifficultyFeatures }
  | { status: "unsupported"; reason: "too-many-states" }
  | { status: "invalid"; reason: "unsolvable" };

type Node = {
  waitingCount: number;
  boardedCount: number;
  isCleared: boolean;
  /** `isPlayable` が偽の盤面になる車は出せない。`guarded-exit.ts` と同じ決まりにそろえる。 */
  isPlayable: boolean;
  moves: { carId: number; next: Node }[];
  canClear: boolean;
  /** ここから続けて出せる最大の手数。 */
  longestPlay: number;
};

type Choice = (node: Node) => Node["moves"];

/** 盤面の数が上限を超えたら `null`。 */
function createGraph(
  problem: ShuttleParkingProblem,
  stateLimit: number,
): Node | null {
  const game = new StateGame(problem);
  const nodes = new Map<string, Node>();

  function visit(state: SearchState): Node | null {
    const key = game.createKey(state);
    const known = nodes.get(key);
    if (known) return known;
    if (nodes.size >= stateLimit) return null;
    const node: Node = {
      waitingCount: state.waiting.length,
      boardedCount: state.boardedCount,
      isCleared: game.isCleared(state),
      isPlayable: false,
      moves: [],
      canClear: false,
      longestPlay: 0,
    };
    nodes.set(key, node);
    for (const carId of game.listExitableCarIds(state)) {
      const next = visit(game.exit(state, carId));
      if (!next) return null;
      node.moves.push({ carId, next });
    }
    node.isPlayable =
      node.isCleared ||
      node.moves.some(
        ({ next }) => next.isCleared || next.waitingCount < problem.bayCount,
      );
    node.moves = node.moves.filter(({ next }) => next.isPlayable);
    node.canClear =
      node.isCleared || node.moves.some(({ next }) => next.canClear);
    node.longestPlay = node.moves.reduce(
      (longest, { next }) => Math.max(longest, next.longestPlay + 1),
      0,
    );
    return node;
  }

  return visit(game.start);
}

function measureStuckRate(start: Node, choose: Choice): number {
  const clearRates = new Map<Node, number>();
  function measure(node: Node): number {
    if (node.isCleared) return 1;
    if (!node.canClear) return 0;
    const known = clearRates.get(node);
    if (known !== undefined) return known;
    const choices = choose(node);
    const rate =
      choices.reduce((sum, { next }) => sum + measure(next), 0) /
      choices.length;
    clearRates.set(node, rate);
    return rate;
  }
  return 1 - measure(start);
}

export function analyzeShuttleParkingDifficulty(
  problem: ShuttleParkingProblem,
  stateLimit = SHUTTLE_PARKING_STATE_LIMIT,
): ShuttleParkingDifficultyAnalysis {
  const start = createGraph(problem, stateLimit);
  if (!start) return { status: "unsupported", reason: "too-many-states" };
  if (!start.canClear) return { status: "invalid", reason: "unsolvable" };

  function preferHeadColor(node: Node, moves: Node["moves"]): Node["moves"] {
    const headColor = problem.passengers[node.boardedCount];
    const matching = moves.filter(
      ({ carId }) => problem.lot.cars[carId]!.color === headColor,
    );
    return matching.length > 0 ? matching : moves;
  }

  return {
    status: "analyzed",
    features: {
      randomStuckRate: measureStuckRate(start, ({ moves }) => moves),
      naturalStuckRate: measureStuckRate(start, (node) =>
        preferHeadColor(node, node.moves),
      ),
      lookAheadStuckRate: measureStuckRate(start, (node) => {
        const safe = node.moves.filter(
          ({ next }) =>
            next.canClear || next.longestPlay + 1 > LOOK_AHEAD_MOVES,
        );
        return preferHeadColor(node, safe);
      }),
    },
  };
}
