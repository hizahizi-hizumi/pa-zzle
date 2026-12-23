import type { ShuttleParkingProblem } from "@/games/shuttle-parking/problem/problem";
import { SHUTTLE_PARKING_STATE_LIMIT } from "@/games/shuttle-parking/puzzle/clearability";
import {
  type SearchState,
  StateGame,
} from "@/games/shuttle-parking/puzzle/state-game";

/** 出す車そのものを1手目と数える。 */
const LOOK_AHEAD_MOVES = 3;

/** 出す順の最後の、待機枠と同じ数の車を除いて3等分する。そこまで進むと、選び方で結果が変わることはほとんど無い。 */
export const SHUTTLE_PARKING_PHASES = ["early", "middle", "late"] as const;

export type ShuttleParkingMissteps = Record<
  (typeof SHUTTLE_PARKING_PHASES)[number],
  number
>;

/**
 * 「割合」は、問題を最初から遊んだときに手詰まりになる割合（0〜1）。
 * どの遊び方も、出した時か次の1台で必ず手詰まりになる車は選ばない。そこまでは誰でも気づくとみなし、手数にも数えない。
 */
export type ShuttleParkingDifficultyFeatures = {
  /** 選べる車の全部から選ぶ。 */
  randomStuckRate: number;
  /** 先頭の乗客と同じ色の車から選び、無ければどれからでも選ぶ。 */
  naturalStuckRate: number;
  /** `LOOK_AHEAD_MOVES` 手のうちに必ず手詰まりになる車を除いてから、自然な手を選ぶ。 */
  lookAheadStuckRate: number;
  /**
   * 解ける盤面を保って進むとき、次の1台で解けなくしてしまう確率を、区間ごとに足したもの。
   * `random` はその1台を選べる車の全部から、`natural` は自然な手から選ぶ。
   * どちらも、解ける自然な手（無ければ、ほかの解ける車）で進んだ盤面で測る。
   */
  missteps: Record<"random" | "natural", ShuttleParkingMissteps>;
};

export type ShuttleParkingDifficultyAnalysis =
  | { status: "analyzed"; features: ShuttleParkingDifficultyFeatures }
  | { status: "unsupported"; reason: "too-many-states" }
  | { status: "invalid"; reason: "unsolvable" };

type Node = {
  waitingCount: number;
  boardedCount: number;
  isCleared: boolean;
  /** 偽なら、もう手詰まりか、次の1台で必ず手詰まりになる。偽の盤面になる車は、どの遊び方でも選ばない。 */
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

function listSolvingMoves(moves: Node["moves"]): Node["moves"] {
  return moves.filter(({ next }) => next.canClear);
}

function measureMissteppedProbability(
  probability: number,
  moves: Node["moves"],
): number {
  const missteps = moves.filter(({ next }) => !next.canClear);
  return (probability * missteps.length) / moves.length;
}

/** 盤面ごとの、そこを通る確率を1台ぶん進める。 */
function advanceSolvably(
  reached: ReadonlyMap<Node, number>,
  choose: Choice,
): Map<Node, number> {
  const advanced = new Map<Node, number>();
  for (const [node, probability] of reached) {
    const preferred = listSolvingMoves(choose(node));
    const solving =
      preferred.length > 0 ? preferred : listSolvingMoves(node.moves);
    for (const { next } of solving) {
      advanced.set(
        next,
        (advanced.get(next) ?? 0) + probability / solving.length,
      );
    }
  }
  return advanced;
}

function measureMissteps(
  start: Node,
  choiceCount: number,
  chooseNaturally: Choice,
): ShuttleParkingDifficultyFeatures["missteps"] {
  const missteps = {
    random: { early: 0, middle: 0, late: 0 },
    natural: { early: 0, middle: 0, late: 0 },
  };
  let reached = new Map([[start, 1]]);
  for (let index = 0; index < choiceCount; index += 1) {
    const phase =
      SHUTTLE_PARKING_PHASES[
        Math.floor((index * SHUTTLE_PARKING_PHASES.length) / choiceCount)
      ]!;
    for (const [node, probability] of reached) {
      missteps.random[phase] += measureMissteppedProbability(
        probability,
        node.moves,
      );
      missteps.natural[phase] += measureMissteppedProbability(
        probability,
        chooseNaturally(node),
      );
    }
    reached = advanceSolvably(reached, chooseNaturally);
  }
  return missteps;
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

  const chooseAny: Choice = ({ moves }) => moves;
  const chooseNaturally: Choice = (node) => preferHeadColor(node, node.moves);
  return {
    status: "analyzed",
    features: {
      randomStuckRate: measureStuckRate(start, chooseAny),
      naturalStuckRate: measureStuckRate(start, chooseNaturally),
      lookAheadStuckRate: measureStuckRate(start, (node) => {
        const safe = node.moves.filter(
          ({ next }) =>
            next.canClear || next.longestPlay + 1 > LOOK_AHEAD_MOVES,
        );
        return preferHeadColor(node, safe);
      }),
      missteps: measureMissteps(
        start,
        Math.max(0, problem.lot.cars.length - problem.bayCount),
        chooseNaturally,
      ),
    },
  };
}
