import {
  analyzeShuttleParkingDifficulty,
  SHUTTLE_PARKING_PHASES,
  type ShuttleParkingMissteps,
} from "@/games/shuttle-parking/problem/difficulty-analysis";
import { generateShuttleParkingProblem } from "@/games/shuttle-parking/problem/generator";
import type { ShuttleParkingProblem } from "@/games/shuttle-parking/problem/problem";
import {
  createShuttleParkingInitialState,
  exitShuttleParkingCar,
  isShuttleParkingCleared,
  isShuttleParkingStuck,
  type ShuttleParkingState,
} from "@/games/shuttle-parking/puzzle/rules";

type Move = { carId: number; next: ShuttleParkingState };

/** 分析とは別に、本番の決まりだけで値を求め直す。 */
function measureBySessionRules(problem: ShuttleParkingProblem) {
  const moveCache = new Map<string, Move[]>();
  const createKey = ({ parkedCarIds, waitingCars }: ShuttleParkingState) =>
    `${parkedCarIds}|${waitingCars.map((car) => `${car.carId}.${car.seatedCount}`)}`;

  function listExits(state: ShuttleParkingState): Move[] {
    return state.parkedCarIds.flatMap((carId) => {
      const exit = exitShuttleParkingCar(problem, state, carId);
      return exit.outcome === "exited" ? [{ carId, next: exit.state }] : [];
    });
  }

  /** 出した時か次の1台で必ず手詰まりになる車は、選ばない。 */
  function listMoves(state: ShuttleParkingState): Move[] {
    const key = createKey(state);
    const known = moveCache.get(key);
    if (known) return known;
    const moves = listExits(state).filter(
      ({ next }) =>
        isShuttleParkingCleared(problem, next) ||
        listExits(next).some(
          (following) => !isShuttleParkingStuck(problem, following.next),
        ),
    );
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
  const canClear = (state: ShuttleParkingState) => measureRandomly(state) < 1;
  const measureRandomly = measure(listMoves);
  const listNaturalMoves = (state: ShuttleParkingState) =>
    preferHead(state, listMoves(state));

  /** 解ける自然な手の進み方を1つずつたどり、間違える確率を、その進み方になる確率をかけて足す。 */
  function measureMissteps() {
    const missteps = {
      random: { early: 0, middle: 0, late: 0 },
      natural: { early: 0, middle: 0, late: 0 },
    };
    const choiceCount = problem.lot.cars.length - problem.bayCount;
    function listSolving(moves: Move[]): Move[] {
      return moves.filter(({ next }) => canClear(next));
    }
    function follow(state: ShuttleParkingState, probability: number): void {
      const exitedCount = problem.lot.cars.length - state.parkedCarIds.length;
      if (exitedCount >= choiceCount) return;
      const ratio = exitedCount / choiceCount;
      const phase = ratio < 1 / 3 ? "early" : ratio < 2 / 3 ? "middle" : "late";
      const moves = listMoves(state);
      const natural = listNaturalMoves(state);
      missteps.random[phase] +=
        probability * (1 - listSolving(moves).length / moves.length);
      missteps.natural[phase] +=
        probability * (1 - listSolving(natural).length / natural.length);
      const solving =
        listSolving(natural).length > 0
          ? listSolving(natural)
          : listSolving(moves);
      for (const { next } of solving) {
        follow(next, probability / solving.length);
      }
    }
    follow(initial, 1);
    return missteps;
  }

  return {
    randomStuckRate: measureRandomly(initial),
    naturalStuckRate: measure(listNaturalMoves)(initial),
    lookAheadStuckRate: measure((state) =>
      preferHead(
        state,
        listMoves(state).filter(({ next }) => !isDoomedWithin(next, 2)),
      ),
    )(initial),
    missteps: measureMissteps(),
  };
}

function closeToEach({ early, middle, late }: ShuttleParkingMissteps) {
  return {
    early: expect.closeTo(early, 9),
    middle: expect.closeTo(middle, 9),
    late: expect.closeTo(late, 9),
  };
}

describe("analyzeShuttleParkingDifficulty", () => {
  const problems: ShuttleParkingProblem[] = [];
  for (let index = 0; problems.length < 40; index += 1) {
    const problem = generateShuttleParkingProblem(
      {
        size: 7,
        carCount: { minimum: 10, maximum: 11 },
        colorCount: 5,
        placementDrawCount: 3,
      },
      `analysis:${index}`,
    );
    if (problem) problems.push(problem);
  }

  test("手詰まりになる割合と間違える見込みが、本番の決まりで求め直した値と一致すること", () => {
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
          missteps: {
            random: closeToEach(expected.missteps.random),
            natural: closeToEach(expected.missteps.natural),
          },
        },
      });
    });
  });

  test("照合に使う問題は、どの区間にも間違える所を含むこと", () => {
    const missteps = problems.flatMap((problem) => {
      const analysis = analyzeShuttleParkingDifficulty(problem);
      return analysis.status === "analyzed"
        ? [analysis.features.missteps.natural]
        : [];
    });

    const coveredPhases = SHUTTLE_PARKING_PHASES.filter((phase) =>
      missteps.some((value) => value[phase] > 0),
    );

    expect(coveredPhases).toEqual([...SHUTTLE_PARKING_PHASES]);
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
