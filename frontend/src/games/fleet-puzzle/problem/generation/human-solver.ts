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
  canPlaceRemainingFleet,
  createInitialSlotCandidates,
  type FleetPuzzleRemainingFleet,
  type FleetPuzzleSlotCandidates,
  listShipRuns,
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
 */
export type FleetPuzzleHumanSolveOptions = {
  hardestTier?: FleetPuzzleReadingTier;
  readsFleet?: boolean;
  readsShapes?: boolean;
  decideOneAtATime?: ProblemRandom;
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

type LookaheadResult = {
  reading: FleetPuzzleReading;
  effectiveTrialCount: number;
  candidates: FleetPuzzleSlotCandidates | null;
};

function isLookaheadTier(tier: FleetPuzzleReadingTier): tier is LookaheadTier {
  return tier in lookaheadByTier;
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
    narrowed === null || !canPlaceRemainingFleet(board, separated, narrowed)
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
): LookaheadResult | null {
  const { geometry } = board;
  const { ships, water } = reading;
  const candidates = remainingFleet?.candidates ?? null;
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
  let nextCandidates = candidates;
  if (remainingFleet && longest && longest.length > 1) {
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
        shipCounts: new Map([[length, count]]),
        candidates: new Map([[length, kept]]),
      });
      if (placed === null) {
        return null;
      }
      takePlacement(placed);
      nextCandidates = new Map(remainingFleet.candidates).set(length, kept);
    }
    if (checksFleet) {
      const joint = applyJointPlacementReading(
        board,
        reading,
        {
          shipCounts: remainingFleet.shipCounts,
          candidates: nextCandidates ?? remainingFleet.candidates,
        },
        length,
      );
      if (joint === null) {
        return null;
      }
      takePlacement(joint.reading);
      nextCandidates = joint.candidates;
    }
  }
  const next = toConsistentReading(nextShips, nextWater);
  return (
    next && { reading: next, effectiveTrialCount, candidates: nextCandidates }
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

type TierReading = LookaheadResult & {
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
  }: FleetPuzzleHumanSolveOptions = {},
): FleetPuzzleHumanSolveTrace {
  const hardestTierIndex = fleetPuzzleReadingTiers.indexOf(hardestTier);
  const allowedTiers = fleetPuzzleReadingTiers.slice(0, hardestTierIndex + 1);
  const stalls: FleetPuzzleStall[] = [];
  let reading = createInitialReading(board, readsShapes);
  let candidates = readsFleet
    ? createInitialSlotCandidates(board, reading, readsShapes)
    : null;

  function applyTier(
    tier: Exclude<FleetPuzzleReadingTier, "basic">,
    remainingFleet: FleetPuzzleRemainingFleet | null,
  ): LookaheadResult | FleetPuzzleReading | null {
    if (tier === "shape") {
      return readsShapes ? applyShapeReading(board, reading) : reading;
    }
    if (isLookaheadTier(tier)) {
      const lookahead = lookaheadByTier[tier];
      return lookahead.checksFleet && remainingFleet === null
        ? reading
        : applyLookahead(board, reading, remainingFleet, lookahead);
    }
    if (remainingFleet === null) {
      return reading;
    }
    switch (tier) {
      case "continuation":
        return applyContinuationReading(board, reading, remainingFleet);
      case "placement":
        return applyPlacementReading(board, reading, remainingFleet);
      case "line-filling":
        return applyLineFillingReading(board, reading, remainingFleet);
    }
  }

  /** いちばん下の段で進める。進めなくなれば `stuck`、行き詰まれば `null`。 */
  function advance(): TierReading | "stuck" | null {
    let remainingFleet: FleetPuzzleRemainingFleet | null = null;
    for (const tier of allowedTiers) {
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
      const applied = applyTier(tier, remainingFleet);
      if (applied === null) {
        return null;
      }
      const result =
        "reading" in applied
          ? applied
          : {
              reading: applied,
              effectiveTrialCount:
                countCells(getUndecidedCells(board, reading)) -
                countCells(getUndecidedCells(board, applied)),
              candidates,
            };
      if (!isSameReading(result.reading, reading)) {
        return { tier, ...result };
      }
      if (remainingFleet !== null && result.candidates !== null) {
        candidates = result.candidates;
        remainingFleet = { ...remainingFleet, candidates };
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
    status: isContradictory(board, completed) ? "stuck" : "solved",
    reading: completed,
    stalls,
  };
}
