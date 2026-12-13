import type { TsumeShogiMove } from "@/games/tsume-shogi/puzzle/moves";
import {
  getTsumeShogiSideToMove,
  type TsumeShogiPosition,
} from "@/games/tsume-shogi/puzzle/position";
import {
  isTsumeShogiInterposition,
  TsumeShogiSearchPosition,
  toTsumeShogiMove,
} from "@/games/tsume-shogi/puzzle/search-position";

export type TsumeShogiInterpositionRule = "counted" | "ignored";

type BoundRecord = {
  provenWithin: number;
  disprovenWithin: number;
};

export class TsumeShogiMateSearch {
  readonly #interpositionRule: TsumeShogiInterpositionRule;
  readonly #bounds = new Map<string, BoundRecord>();
  #nodeCount = 0;

  constructor(interpositionRule: TsumeShogiInterpositionRule = "counted") {
    this.#interpositionRule = interpositionRule;
  }

  get interpositionRule(): TsumeShogiInterpositionRule {
    return this.#interpositionRule;
  }

  get nodeCount(): number {
    return this.#nodeCount;
  }

  isMateWithin(state: TsumeShogiSearchPosition, plies: number): boolean {
    return state.sideToMove === "attacker"
      ? this.#attackerMates(state, plies)
      : this.#defenderIsMated(state, plies);
  }

  findShortestMate(
    state: TsumeShogiSearchPosition,
    maximumPlies: number,
  ): number | null {
    const start = state.sideToMove === "attacker" ? 1 : 0;
    for (let plies = start; plies <= maximumPlies; plies += 2) {
      if (this.isMateWithin(state, plies)) {
        return plies;
      }
    }
    return null;
  }

  #attackerMates(state: TsumeShogiSearchPosition, plies: number): boolean {
    if (plies < 1) {
      return false;
    }
    const known = this.#lookup(state.key, plies);
    if (known !== null) {
      return known;
    }
    this.#nodeCount += 1;
    let mates = false;
    for (const check of state.listAttackerChecks()) {
      state.play(check);
      mates = this.#defenderIsMated(state, plies - 1);
      state.undo(check);
      if (mates) {
        break;
      }
    }
    this.#record(state.key, plies, mates);
    return mates;
  }

  #defenderIsMated(state: TsumeShogiSearchPosition, plies: number): boolean {
    const known = this.#lookup(state.key, plies);
    if (known !== null) {
      return known;
    }
    this.#nodeCount += 1;
    let mated = true;
    for (const response of state.generateDefenderResponses()) {
      if (
        this.#interpositionRule === "ignored" &&
        isTsumeShogiInterposition(response)
      ) {
        continue;
      }
      if (plies < 2) {
        mated = false;
        break;
      }
      state.play(response);
      const stillMated = this.#attackerMates(state, plies - 1);
      state.undo(response);
      if (!stillMated) {
        mated = false;
        break;
      }
    }
    this.#record(state.key, plies, mated);
    return mated;
  }

  #lookup(key: string, plies: number): boolean | null {
    const record = this.#bounds.get(key);
    if (record === undefined) {
      return null;
    }
    if (plies >= record.provenWithin) {
      return true;
    }
    if (plies <= record.disprovenWithin) {
      return false;
    }
    return null;
  }

  #record(key: string, plies: number, mates: boolean): void {
    const record = this.#bounds.get(key) ?? {
      provenWithin: Number.POSITIVE_INFINITY,
      disprovenWithin: -1,
    };
    if (mates) {
      record.provenWithin = Math.min(record.provenWithin, plies);
    } else {
      record.disprovenWithin = Math.max(record.disprovenWithin, plies);
    }
    this.#bounds.set(key, record);
  }
}

export function isTsumeShogiMateWithin(
  position: TsumeShogiPosition,
  plies: number,
): boolean {
  return new TsumeShogiMateSearch().isMateWithin(
    new TsumeShogiSearchPosition(position),
    plies,
  );
}

export function findTsumeShogiRefutation(
  position: TsumeShogiPosition,
  remainingPlies: number,
): TsumeShogiMove | null {
  if (getTsumeShogiSideToMove(position) !== "defender") {
    throw new RangeError("玉方の手番ではありません");
  }
  const state = new TsumeShogiSearchPosition(position);
  const search = new TsumeShogiMateSearch();
  const responses = state.listDefenderResponses();
  const ordered = [
    ...responses.filter(function isNotInterposition(move) {
      return !isTsumeShogiInterposition(move);
    }),
    ...responses.filter(isTsumeShogiInterposition),
  ];
  for (const response of ordered) {
    state.play(response);
    const mates = search.isMateWithin(state, remainingPlies - 1);
    state.undo(response);
    if (!mates) {
      return toTsumeShogiMove(response);
    }
  }
  return null;
}

export function findTsumeShogiLongestResistance(
  position: TsumeShogiPosition,
  remainingPlies: number,
): TsumeShogiMove | null {
  if (getTsumeShogiSideToMove(position) !== "defender") {
    throw new RangeError("玉方の手番ではありません");
  }
  const state = new TsumeShogiSearchPosition(position);
  const search = new TsumeShogiMateSearch();
  const responses = state.listDefenderResponses();
  const ordered = [
    ...responses.filter(function isNotInterposition(move) {
      return !isTsumeShogiInterposition(move);
    }),
    ...responses.filter(isTsumeShogiInterposition),
  ];
  let longest: { response: TsumeShogiMove; plies: number } | null = null;
  for (const response of ordered) {
    state.play(response);
    const plies = search.findShortestMate(state, remainingPlies - 1);
    state.undo(response);
    if (plies === null) {
      return null;
    }
    if (longest === null || plies > longest.plies) {
      longest = { response: toTsumeShogiMove(response), plies };
    }
  }
  return longest?.response ?? null;
}
