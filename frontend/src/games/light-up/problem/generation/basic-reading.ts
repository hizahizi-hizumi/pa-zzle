import type { LightUpReadingBoard } from "@/games/light-up/problem/generation/reading-board";

/**
 * 読みの途中の盤面。どれも白いマスの番号ごとの 0/1。
 * - `blocked`: 置かないと決まったマス。映っているマスに置くと映り合うので、カメラの無い映っているマスは常に含める。
 *   盤面が映っている床を見せる補助に当たる。
 */
export type LightUpReadingState = {
  bulbs: Uint8Array;
  blocked: Uint8Array;
  lit: Uint8Array;
};

export type LightUpBasicRound = {
  clueBulbs: Uint8Array;
  clueBlocked: Uint8Array;
  lightBulbs: Uint8Array;
};

/** 新たに決まったマスの数。視界で決まるカメラは、数字でも決まるものを除いて数える。 */
export type LightUpBasicRoundCount = {
  clueBulbCount: number;
  clueBlockedCount: number;
  lightBulbCount: number;
};

export function createLightUpCellSet(board: LightUpReadingBoard): Uint8Array {
  return new Uint8Array(board.cellCount);
}

export function countLightUpCells(cells: Uint8Array): number {
  let count = 0;
  for (const cell of cells) {
    count += cell;
  }
  return count;
}

export function isLightUpUndecided(
  state: LightUpReadingState,
  cellIndex: number,
): boolean {
  return state.bulbs[cellIndex] === 0 && state.blocked[cellIndex] === 0;
}

export function countLightUpUndecided(state: LightUpReadingState): number {
  let count = 0;
  for (let cellIndex = 0; cellIndex < state.bulbs.length; cellIndex += 1) {
    if (isLightUpUndecided(state, cellIndex)) {
      count += 1;
    }
  }
  return count;
}

/** カメラから映っているマスを求め、置かないマスに入れる。カメラと置かないが重なれば `null`。 */
export function normalizeLightUpReading(
  board: LightUpReadingBoard,
  bulbs: Uint8Array,
  blocked: Uint8Array,
): LightUpReadingState | null {
  const lit = createLightUpCellSet(board);
  for (let cellIndex = 0; cellIndex < board.cellCount; cellIndex += 1) {
    if (bulbs[cellIndex] === 1) {
      for (const seen of board.sights[cellIndex] ?? []) {
        lit[seen] = 1;
      }
    }
  }
  const nextBlocked = blocked.slice();
  for (let cellIndex = 0; cellIndex < board.cellCount; cellIndex += 1) {
    if (lit[cellIndex] === 1 && bulbs[cellIndex] === 0) {
      nextBlocked[cellIndex] = 1;
    }
  }
  for (let cellIndex = 0; cellIndex < board.cellCount; cellIndex += 1) {
    if (bulbs[cellIndex] === 1 && nextBlocked[cellIndex] === 1) {
      return null;
    }
  }
  return { bulbs, blocked: nextBlocked, lit };
}

export function createInitialLightUpReading(
  board: LightUpReadingBoard,
): LightUpReadingState | null {
  return normalizeLightUpReading(
    board,
    createLightUpCellSet(board),
    createLightUpCellSet(board),
  );
}

/** カメラが映り合う、数字に接するカメラが多すぎるか足りなくなる、映せる候補の無いマスがある、のどれか。 */
export function isLightUpReadingContradiction(
  board: LightUpReadingBoard,
  state: LightUpReadingState,
): boolean {
  const { bulbs, blocked, lit } = state;
  for (let cellIndex = 0; cellIndex < board.cellCount; cellIndex += 1) {
    if (bulbs[cellIndex] !== 1) {
      continue;
    }
    for (const seen of board.sights[cellIndex] ?? []) {
      if (seen !== cellIndex && bulbs[seen] === 1) {
        return true;
      }
    }
  }
  for (const { neighbors, count } of board.clues) {
    let bulbCount = 0;
    let undecidedCount = 0;
    for (const neighbor of neighbors) {
      if (bulbs[neighbor] === 1) {
        bulbCount += 1;
      } else if (blocked[neighbor] === 0) {
        undecidedCount += 1;
      }
    }
    if (bulbCount > count || bulbCount + undecidedCount < count) {
      return true;
    }
  }
  for (let cellIndex = 0; cellIndex < board.cellCount; cellIndex += 1) {
    if (lit[cellIndex] === 1) {
      continue;
    }
    const canBeLit = (board.sights[cellIndex] ?? []).some((seen) =>
      isLightUpUndecided(state, seen),
    );
    if (!canBeLit) {
      return true;
    }
  }
  return false;
}

/**
 * 基本の読みを盤面全体へ同時に当てる。
 * - 数字: 足りた数字の残りの隣は置かない。残りの隣の数と足りない数が同じなら全部に置く。
 * - 視界: まだ映っていないマスを映せる候補（自分を含め、見える範囲の未定のマス）が1つだけなら、そこに置く。
 */
export function readLightUpBasicRound(
  board: LightUpReadingBoard,
  state: LightUpReadingState,
): LightUpBasicRound {
  const clueBulbs = createLightUpCellSet(board);
  const clueBlocked = createLightUpCellSet(board);
  const lightBulbs = createLightUpCellSet(board);
  for (const { neighbors, count } of board.clues) {
    const undecided = neighbors.filter((neighbor) =>
      isLightUpUndecided(state, neighbor),
    );
    if (undecided.length === 0) {
      continue;
    }
    const bulbCount = neighbors.filter(
      (neighbor) => state.bulbs[neighbor] === 1,
    ).length;
    const missing = count - bulbCount;
    if (missing === 0) {
      for (const neighbor of undecided) {
        clueBlocked[neighbor] = 1;
      }
    } else if (missing === undecided.length) {
      for (const neighbor of undecided) {
        clueBulbs[neighbor] = 1;
      }
    }
  }
  for (let cellIndex = 0; cellIndex < board.cellCount; cellIndex += 1) {
    if (state.lit[cellIndex] === 1) {
      continue;
    }
    let candidate = -1;
    let candidateCount = 0;
    for (const seen of board.sights[cellIndex] ?? []) {
      if (isLightUpUndecided(state, seen)) {
        candidate = seen;
        candidateCount += 1;
      }
    }
    if (candidateCount === 1) {
      lightBulbs[candidate] = 1;
    }
  }
  return { clueBulbs, clueBlocked, lightBulbs };
}

type BasicRoundAdvance = {
  bulbs: Uint8Array;
  blocked: Uint8Array;
  count: LightUpBasicRoundCount;
  decidedCount: number;
};

export function advanceLightUpBasicRound(
  state: LightUpReadingState,
  { clueBulbs, clueBlocked, lightBulbs }: LightUpBasicRound,
): BasicRoundAdvance {
  const bulbs = state.bulbs.slice();
  const blocked = state.blocked.slice();
  const count = { clueBulbCount: 0, clueBlockedCount: 0, lightBulbCount: 0 };
  let decidedCount = 0;
  for (let cellIndex = 0; cellIndex < bulbs.length; cellIndex += 1) {
    const isBulb = state.bulbs[cellIndex] === 1;
    if (!isBulb && clueBulbs[cellIndex] === 1) {
      count.clueBulbCount += 1;
    }
    if (!isBulb && clueBulbs[cellIndex] === 0 && lightBulbs[cellIndex] === 1) {
      count.lightBulbCount += 1;
    }
    if (
      !isBulb &&
      (clueBulbs[cellIndex] === 1 || lightBulbs[cellIndex] === 1)
    ) {
      bulbs[cellIndex] = 1;
      decidedCount += 1;
    }
    if (state.blocked[cellIndex] === 0 && clueBlocked[cellIndex] === 1) {
      count.clueBlockedCount += 1;
      blocked[cellIndex] = 1;
      decidedCount += 1;
    }
  }
  return { bulbs, blocked, count, decidedCount };
}

export type LightUpBasicFixpoint = {
  state: LightUpReadingState;
  rounds: LightUpBasicRoundCount[];
};

/** 基本の読みを止まるまで当てる。矛盾したら `null`。 */
export function fixLightUpBasicReading(
  board: LightUpReadingBoard,
  initial: LightUpReadingState,
): LightUpBasicFixpoint | null {
  let state = initial;
  const rounds: LightUpBasicRoundCount[] = [];
  while (true) {
    if (isLightUpReadingContradiction(board, state)) {
      return null;
    }
    const advance = advanceLightUpBasicRound(
      state,
      readLightUpBasicRound(board, state),
    );
    if (advance.decidedCount === 0) {
      break;
    }
    rounds.push(advance.count);
    const next = normalizeLightUpReading(board, advance.bulbs, advance.blocked);
    if (!next) {
      return null;
    }
    state = next;
  }
  return { state, rounds };
}
