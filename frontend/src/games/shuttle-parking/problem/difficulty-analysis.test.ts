import { shuttleParkingDifficultyCriteria } from "@/games/shuttle-parking/difficulty";
import { analyzeShuttleParkingDifficulty } from "@/games/shuttle-parking/problem/difficulty-analysis";
import { generateShuttleParkingProblem } from "@/games/shuttle-parking/problem/generator";
import type { ShuttleParkingProblem } from "@/games/shuttle-parking/problem/problem";
import { exitShuttleParkingCarGuarded } from "@/games/shuttle-parking/puzzle/guarded-exit";
import {
  createShuttleParkingInitialState,
  isShuttleParkingCleared,
  type ShuttleParkingState,
} from "@/games/shuttle-parking/puzzle/rules";

type Move = { carId: number; next: ShuttleParkingState };

/** 分析とは別に、本番の出し方だけで手詰まりになる割合を求め直す。 */
function measureBySessionRules(problem: ShuttleParkingProblem) {
  const moveCache = new Map<string, Move[]>();
  const createKey = ({ parkedCarIds, waitingCars }: ShuttleParkingState) =>
    `${parkedCarIds}|${waitingCars.map((car) => `${car.carId}.${car.seatedCount}`)}`;

  function listMoves(state: ShuttleParkingState): Move[] {
    const key = createKey(state);
    const known = moveCache.get(key);
    if (known) return known;
    const moves = state.parkedCarIds.flatMap((carId) => {
      const exit = exitShuttleParkingCarGuarded(problem, state, carId);
      return exit.outcome === "exited" ? [{ carId, next: exit.state }] : [];
    });
    moveCache.set(key, moves);
    return moves;
  }

  function preferHead(state: ShuttleParkingState, moves: Move[]): Move[] {
    const head = moves.filter(
      ({ carId }) =>
        problem.lot.cars[carId]!.color ===
        problem.passengers[state.boardedCount],
    );
    return head.length > 0 ? head : moves;
  }

  function isDoomedWithin(state: ShuttleParkingState, moves: number): boolean {
    if (isShuttleParkingCleared(problem, state)) return false;
    const next = listMoves(state);
    if (next.length === 0) return true;
    return (
      moves > 0 && next.every((move) => isDoomedWithin(move.next, moves - 1))
    );
  }

  function measure(
    choose: (state: ShuttleParkingState) => Move[],
  ): (state: ShuttleParkingState) => number {
    const known = new Map<string, number>();
    return function measureStuckRate(state): number {
      if (isShuttleParkingCleared(problem, state)) return 0;
      const key = createKey(state);
      const cached = known.get(key);
      if (cached !== undefined) return cached;
      const moves = choose(state);
      const rate =
        moves.length === 0
          ? 1
          : moves.reduce((sum, { next }) => sum + measureStuckRate(next), 0) /
            moves.length;
      known.set(key, rate);
      return rate;
    };
  }

  const initial = createShuttleParkingInitialState(problem);
  return {
    randomStuckRate: measure(listMoves)(initial),
    naturalStuckRate: measure((state) => preferHead(state, listMoves(state)))(
      initial,
    ),
    lookAheadStuckRate: measure((state) =>
      preferHead(
        state,
        listMoves(state).filter(({ next }) => !isDoomedWithin(next, 2)),
      ),
    )(initial),
  };
}

describe("analyzeShuttleParkingDifficulty", () => {
  const problems: ShuttleParkingProblem[] = [];
  for (let index = 0; problems.length < 12; index += 1) {
    const problem = generateShuttleParkingProblem(
      shuttleParkingDifficultyCriteria["1"].generationProfile,
      `analysis:${index}`,
    );
    if (problem) problems.push(problem);
  }

  test("手詰まりになる割合が、本番の出し方で盤面を全部たどった値と一致すること", () => {
    const analyses = problems.map((problem) =>
      analyzeShuttleParkingDifficulty(problem),
    );

    analyses.forEach((analysis, index) => {
      const expected = measureBySessionRules(problems[index]!);
      expect(analysis).toEqual({
        status: "analyzed",
        features: {
          randomStuckRate: expect.closeTo(expected.randomStuckRate, 9),
          naturalStuckRate: expect.closeTo(expected.naturalStuckRate, 9),
          lookAheadStuckRate: expect.closeTo(expected.lookAheadStuckRate, 9),
        },
      });
    });
  });

  test("調べる盤面が上限を超える問題は、評価できないとすること", () => {
    const analysis = analyzeShuttleParkingDifficulty(problems[0]!, 3);

    expect(analysis).toEqual({
      status: "unsupported",
      reason: "too-many-states",
    });
  });

  test("どう出しても手詰まりになる問題は、問題として成立しないとすること", () => {
    const unsolvable: ShuttleParkingProblem = {
      lot: {
        size: 4,
        openSides: ["top"],
        cars: [
          {
            row: 0,
            column: 0,
            orientation: "vertical",
            capacity: 2,
            color: "a",
          },
          {
            row: 2,
            column: 0,
            orientation: "vertical",
            capacity: 2,
            color: "b",
          },
        ],
      },
      passengers: ["b", "b", "a", "a"],
      bayCount: 1,
    };

    const analysis = analyzeShuttleParkingDifficulty(unsolvable);

    expect(analysis).toEqual({ status: "invalid", reason: "unsolvable" });
  });
});
