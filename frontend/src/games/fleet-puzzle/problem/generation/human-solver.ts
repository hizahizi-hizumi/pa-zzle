import {
  applyBasicReading,
  applyShapeReading,
  createInitialReading,
  type FleetPuzzleReading,
  getUndecidedCells,
  isContradictory,
  isSameReading,
  toConsistentReading,
} from "@/games/fleet-puzzle/problem/generation/basic-reading";
import {
  type CellSet,
  countCells,
  listCells,
  noCells,
  toCellSet,
} from "@/games/fleet-puzzle/problem/generation/cell-set";
import {
  applyContinuationReading,
  applyJointPlacementReading,
  applyPlacementReading,
  areShipsInCandidateSlots,
  canPlaceRemainingFleet,
  countSlots,
  createInitialSlotCandidates,
  type FleetPuzzleRemainingFleet,
  type FleetPuzzleSlotCandidates,
  listShipRuns,
  MAXIMUM_JOINT_COMPARED_COUNT,
  narrowRemainingFleet,
} from "@/games/fleet-puzzle/problem/generation/fleet-reading";
import { applyLineFillingReading } from "@/games/fleet-puzzle/problem/generation/line-reading";
import {
  type FleetPuzzleReadingBoard,
  type FleetPuzzleShipSlot,
  getDiagonalNeighbors,
} from "@/games/fleet-puzzle/problem/generation/reading-board";
import {
  type FleetPuzzleReadingTier,
  fleetPuzzleReadingTiers,
} from "@/games/fleet-puzzle/problem/problem";
import { type ProblemRandom, pickProblemValue } from "@/games/problem-seed";

/**
 * 基本の読みだけでは進めなくなり、1つ上の段の読みを使った所。
 * - `undecidedCount`: そのときの未定のマスの数。
 * - `decidedCount`: その読みで決まったマスの数。
 * - `effectiveTrialCount`: 先読みなら、行き詰まると分かった仮置きの数。ほかの段では `decidedCount` と同じ。
 */
export type FleetPuzzleStall = {
  tier: Exclude<FleetPuzzleReadingTier, "basic">;
  undecidedCount: number;
  decidedCount: number;
  effectiveTrialCount: number;
};

/** `stuck` は、読みで進めなくなったか、行き詰まった盤面。 */
export type FleetPuzzleHumanSolveTrace = {
  status: "solved" | "stuck";
  reading: FleetPuzzleReading;
  stalls: readonly FleetPuzzleStall[];
};

/**
 * - `hardestTier`: この段までの読みを使う。
 * - `readsFleet`: 偽なら船の一覧を知らずに読む（長さの上限も使わない）。
 * - `readsShapes`: 偽なら見えている船の形を見ずに読む。
 * - `decideOneAtATime`: 渡すと、基本の読みより上の読みで言えることを1マスずつ当てる（数え方の変種を測る）。
 * - `jointComparisonLimit`: 長さの違う船をまとめて置く組の数の上限（上限の変種を測る）。
 */
export type FleetPuzzleHumanSolveOptions = {
  hardestTier?: FleetPuzzleReadingTier;
  readsFleet?: boolean;
  readsShapes?: boolean;
  decideOneAtATime?: ProblemRandom;
  jointComparisonLimit?: number;
};

type LookaheadTier = Exclude<
  FleetPuzzleReadingTier,
  "basic" | "shape" | "continuation" | "placement" | "line-filling"
>;

const lookaheadByTier = {
  "one-step": { stepCount: 1, checksFleet: false },
  "one-step-fleet": { stepCount: 1, checksFleet: true },
  "two-step": { stepCount: 2, checksFleet: false },
  "two-step-fleet": { stepCount: 2, checksFleet: true },
  "three-step": { stepCount: 3, checksFleet: false },
  "three-step-fleet": { stepCount: 3, checksFleet: true },
} as const satisfies Record<
  LookaheadTier,
  { stepCount: number; checksFleet: boolean }
>;

type TierResult = {
  reading: FleetPuzzleReading;
  effectiveTrialCount: number;
  candidates: FleetPuzzleSlotCandidates | null;
};

function isLookaheadTier(tier: FleetPuzzleReadingTier): tier is LookaheadTier {
  return tier in lookaheadByTier;
}

function isHarderTier(
  tier: FleetPuzzleReadingTier,
  other: FleetPuzzleReadingTier,
): boolean {
  return (
    fleetPuzzleReadingTiers.indexOf(tier) >
    fleetPuzzleReadingTiers.indexOf(other)
  );
}

function getLongestRemaining(
  shipCounts: ReadonlyMap<number, number>,
): { length: number; count: number } | undefined {
  const longest = [...shipCounts].find(([, count]) => count > 0);
  return longest && { length: longest[0], count: longest[1] };
}

/** 頭の中で置いた盤面から基本の読みを `roundCount` 回進めると、行き詰まるか。 */
function isRefuted(
  board: FleetPuzzleReadingBoard,
  trial: FleetPuzzleReading,
  roundCount: number,
  remainingFleet: FleetPuzzleRemainingFleet | null,
  checksFleet: boolean,
): boolean {
  if (isContradictory(board, trial)) {
    return true;
  }
  let reading = trial;
  for (let round = 0; round < roundCount; round += 1) {
    const next = applyBasicReading(board, reading);
    if (next === null || isContradictory(board, next)) {
      return true;
    }
    if (isSameReading(next, reading)) {
      break;
    }
    reading = next;
  }
  if (remainingFleet === null) {
    return false;
  }
  const { ships, water } = reading;
  const { shipCounts, candidates, foundCells } = remainingFleet;
  const longestLength = getLongestRemaining(shipCounts)?.length ?? 0;
  const tooLong = listShipRuns(board.geometry, ships & ~foundCells).some(
    (run) => countCells(run) > longestLength,
  );
  if (tooLong || !checksFleet) {
    return tooLong;
  }
  const separated = {
    ships,
    water: water | getDiagonalNeighbors(board.geometry, ships),
  };
  const narrowed = narrowRemainingFleet(board, separated, candidates);
  return (
    narrowed === null ||
    !areShipsInCandidateSlots(
      board.geometry,
      narrowed.foundCells & ~foundCells,
      candidates,
    ) ||
    !canPlaceRemainingFleet(board, separated, narrowed)
  );
}

/**
 * 先読み。未定のマスごとに船か海を、続けて残りで最も長い船を置き場所ごとに頭の中で置き、行き詰まる置き方を消す。
 * 船を置くのは、まわりが海になるまでを1手とし、海を置くのは、その行と列の数字を1回進めるまでを1手とする。
 * 船の一覧も見比べるなら、最も長い船から何隻かをまとめて置き、数字に収まる形で入りきらない置き方も消す。
 */
function applyLookahead(
  board: FleetPuzzleReadingBoard,
  reading: FleetPuzzleReading,
  remainingFleet: FleetPuzzleRemainingFleet | null,
  { stepCount, checksFleet }: { stepCount: number; checksFleet: boolean },
  jointComparisonLimit: number,
): TierResult | null {
  const { geometry } = board;
  const { ships, water } = reading;
  const undecided = getUndecidedCells(board, reading);
  let nextShips = ships;
  let nextWater = water;
  let effectiveTrialCount = 0;

  function refutes(trial: FleetPuzzleReading, roundCount: number): boolean {
    return isRefuted(board, trial, roundCount, remainingFleet, checksFleet);
  }

  /** 船の置き方を消して決まったマスを足す。ほかの仮置きで決まらないマスがあれば、効いた仮置きに数える。 */
  function takePlacement(placed: FleetPuzzleReading): void {
    const decided = (placed.ships | placed.water) & undecided;
    if ((decided & ~(nextShips | nextWater)) !== noCells) {
      effectiveTrialCount += 1;
    }
    nextShips |= placed.ships;
    nextWater |= placed.water;
  }

  for (const cellIndex of listCells(undecided)) {
    const cell = toCellSet([cellIndex]);
    const withShip = {
      ships: ships | cell,
      water: water | getDiagonalNeighbors(geometry, cell),
    };
    if (refutes(withShip, stepCount - 1)) {
      nextWater |= cell;
      effectiveTrialCount += 1;
    } else if (refutes({ ships, water: water | cell }, stepCount)) {
      nextShips |= cell;
      effectiveTrialCount += 1;
    }
  }

  const longest =
    remainingFleet && getLongestRemaining(remainingFleet.shipCounts);
  let candidates = remainingFleet?.candidates;
  if (remainingFleet && candidates && longest && longest.length > 1) {
    const { length, count } = longest;
    const slots = remainingFleet.candidates.get(length) ?? [];
    const kept = slots.filter(function survives(slot: FleetPuzzleShipSlot) {
      const withSlot = {
        ships: ships | slot.cells,
        water: water | slot.surroundings,
      };
      return !refutes(withSlot, stepCount - 1);
    });
    if (kept.length < count) {
      return null;
    }
    if (kept.length < slots.length) {
      const placed = applyPlacementReading(board, reading, {
        ...remainingFleet,
        candidates: new Map(remainingFleet.candidates).set(length, kept),
      });
      if (placed === null) {
        return null;
      }
      takePlacement(placed.reading);
      candidates = placed.candidates;
    }
    if (checksFleet) {
      const joint = applyJointPlacementReading(
        board,
        reading,
        { ...remainingFleet, candidates },
        jointComparisonLimit,
      );
      if (joint === null) {
        return null;
      }
      const placedJointly = applyPlacementReading(board, reading, {
        ...remainingFleet,
        candidates: joint.candidates,
      });
      if (placedJointly === null) {
        return null;
      }
      takePlacement({
        ships: joint.reading.ships | placedJointly.reading.ships,
        water: joint.reading.water | placedJointly.reading.water,
      });
      candidates = placedJointly.candidates;
    }
  }
  const next = toConsistentReading(nextShips, nextWater);
  return (
    next && {
      reading: next,
      effectiveTrialCount,
      candidates: candidates ?? null,
    }
  );
}

function keepOneDecision(
  reading: FleetPuzzleReading,
  next: FleetPuzzleReading,
  random: ProblemRandom,
): FleetPuzzleReading {
  const decided: CellSet =
    (next.ships | next.water) & ~(reading.ships | reading.water);
  const cell = toCellSet([pickProblemValue(listCells(decided), random)]);
  return {
    ships: reading.ships | (next.ships & cell),
    water: reading.water | (next.water & cell),
  };
}

type TierReading = TierResult & {
  tier: Exclude<FleetPuzzleReadingTier, "basic">;
};

/**
 * 下の段から読みを使い切り、止まった所でだけ1つ上の段を使って、最後まで解けるかを調べる。
 * 段の中では、言えることを盤面全体へ同時に当てるので、解き順に依らない。
 * どの答えでも成り立つことだけを決めるので、解けた問題は答えが1つになる。
 */
export function traceFleetPuzzleHumanSolve(
  board: FleetPuzzleReadingBoard,
  {
    hardestTier = "three-step-fleet",
    readsFleet = true,
    readsShapes = true,
    decideOneAtATime,
    jointComparisonLimit = MAXIMUM_JOINT_COMPARED_COUNT,
  }: FleetPuzzleHumanSolveOptions = {},
): FleetPuzzleHumanSolveTrace {
  const hardestTierIndex = fleetPuzzleReadingTiers.indexOf(hardestTier);
  const allowedTiers = fleetPuzzleReadingTiers.slice(0, hardestTierIndex + 1);
  const stalls: FleetPuzzleStall[] = [];
  let reading = createInitialReading(board, readsShapes);
  const initialCandidates = readsFleet
    ? createInitialSlotCandidates(board, reading, readsShapes)
    : null;
  let candidates = initialCandidates;

  /** まわりが全部決まった途中のマスは形の読みが見ないので、決まり切った盤面が見えている形と船の一覧に合うかを確かめる。 */
  function isSolution(completed: FleetPuzzleReading): boolean {
    return (
      !isContradictory(board, completed) &&
      (initialCandidates === null ||
        (narrowRemainingFleet(board, completed, initialCandidates) !== null &&
          areShipsInCandidateSlots(
            board.geometry,
            completed.ships,
            initialCandidates,
          )))
    );
  }

  /** 仮置きをしない段の結果。決まったマスの数を、効いた仮置きの数とみなす。 */
  function toTierResult(
    next: FleetPuzzleReading | null,
    nextCandidates = candidates,
  ): TierResult | null {
    return (
      next && {
        reading: next,
        effectiveTrialCount:
          countCells(getUndecidedCells(board, reading)) -
          countCells(getUndecidedCells(board, next)),
        candidates: nextCandidates,
      }
    );
  }

  function applyTier(
    tier: Exclude<FleetPuzzleReadingTier, "basic">,
    remainingFleet: FleetPuzzleRemainingFleet | null,
  ): TierResult | null {
    if (tier === "shape") {
      return toTierResult(
        readsShapes ? applyShapeReading(board, reading) : reading,
      );
    }
    if (isLookaheadTier(tier)) {
      const lookahead = lookaheadByTier[tier];
      return lookahead.checksFleet && remainingFleet === null
        ? toTierResult(reading)
        : applyLookahead(
            board,
            reading,
            remainingFleet,
            lookahead,
            jointComparisonLimit,
          );
    }
    if (remainingFleet === null) {
      return toTierResult(reading);
    }
    switch (tier) {
      case "continuation":
        return toTierResult(
          applyContinuationReading(board, reading, remainingFleet),
        );
      case "placement": {
        const placed = applyPlacementReading(board, reading, remainingFleet);
        return placed && toTierResult(placed.reading, placed.candidates);
      }
      case "line-filling":
        return toTierResult(
          applyLineFillingReading(board, reading, remainingFleet),
        );
    }
  }

  /**
   * いちばん下の段で進める。進めなくなれば `stuck`、行き詰まれば `null`。
   * 先読みが船の置ける場所だけを絞ったら、絞った場所で下の段から読み直し、進めた所はその先読みで進めたと数える。
   */
  function advance(): TierReading | "stuck" | null {
    let narrowingTier: LookaheadTier | null = null;
    let tierIndex = 0;
    let remainingFleet: FleetPuzzleRemainingFleet | null = null;
    while (tierIndex < allowedTiers.length) {
      const tier = allowedTiers[tierIndex] ?? "basic";
      tierIndex += 1;
      if (tier === "basic") {
        continue;
      }
      if (tier !== "shape" && candidates !== null && remainingFleet === null) {
        remainingFleet = narrowRemainingFleet(board, reading, candidates);
        if (remainingFleet === null) {
          return null;
        }
        candidates = remainingFleet.candidates;
      }
      const result = applyTier(tier, remainingFleet);
      if (result === null) {
        return null;
      }
      if (!isSameReading(result.reading, reading)) {
        return narrowingTier !== null && isHarderTier(narrowingTier, tier)
          ? { ...result, tier: narrowingTier, effectiveTrialCount: 1 }
          : { ...result, tier };
      }
      if (remainingFleet !== null && result.candidates !== null) {
        const isNarrowed =
          countSlots(result.candidates) < countSlots(remainingFleet.candidates);
        candidates = result.candidates;
        remainingFleet = { ...remainingFleet, candidates };
        if (isNarrowed && isLookaheadTier(tier)) {
          narrowingTier =
            narrowingTier !== null && isHarderTier(narrowingTier, tier)
              ? narrowingTier
              : tier;
          tierIndex = 0;
        }
      }
    }
    return "stuck";
  }

  while (countCells(reading.ships) !== board.shipCellCount) {
    const basic = applyBasicReading(board, reading);
    if (basic === null) {
      return { status: "stuck", reading, stalls };
    }
    if (!isSameReading(basic, reading)) {
      reading = basic;
      continue;
    }
    if (isContradictory(board, reading)) {
      return { status: "stuck", reading, stalls };
    }
    const advanced = advance();
    if (advanced === null || advanced === "stuck") {
      return { status: "stuck", reading, stalls };
    }
    const next = decideOneAtATime
      ? keepOneDecision(reading, advanced.reading, decideOneAtATime)
      : advanced.reading;
    const undecidedCount = countCells(getUndecidedCells(board, reading));
    stalls.push({
      tier: advanced.tier,
      undecidedCount,
      decidedCount: undecidedCount - countCells(getUndecidedCells(board, next)),
      effectiveTrialCount: advanced.effectiveTrialCount,
    });
    candidates = advanced.candidates;
    reading = next;
  }

  const completed = {
    ships: reading.ships,
    water: board.geometry.allCells & ~reading.ships,
  };
  return {
    status: isSolution(completed) ? "solved" : "stuck",
    reading: completed,
    stalls,
  };
}
