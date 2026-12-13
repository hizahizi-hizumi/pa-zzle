import { TsumeShogiMateSearch } from "@/games/tsume-shogi/puzzle/mate-search";
import type { TsumeShogiMove } from "@/games/tsume-shogi/puzzle/moves";
import type { TsumeShogiPosition } from "@/games/tsume-shogi/puzzle/position";
import {
  isTsumeShogiInterposition,
  type TsumeShogiSearchMove,
  TsumeShogiSearchPosition,
  toTsumeShogiMove,
} from "@/games/tsume-shogi/puzzle/search-position";


export type TsumeShogiAttackerTurn = {
  matingCheckCount: number;
};

export type TsumeShogiDefenderTurn = {
  responseCount: number;
  longestResponseCount: number;
  leftoverTiedResponseCount: number;
};

export type TsumeShogiMainLine = {
  moves: TsumeShogiMove[];
  attackerTurns: TsumeShogiAttackerTurn[];
  defenderTurns: TsumeShogiDefenderTurn[];
  leftoverAttackerPieceCount: number;
  hasDefenderInterposition: boolean;
};

type Evaluation = {
  moves: TsumeShogiSearchMove[];
  attackerTurns: TsumeShogiAttackerTurn[];
  defenderTurns: TsumeShogiDefenderTurn[];
  leftoverAttackerPieceCount: number;
};

export function findTsumeShogiShortestMate(
  position: TsumeShogiPosition,
  maximumPlies: number,
): number | null {
  return new TsumeShogiMateSearch().findShortestMate(
    new TsumeShogiSearchPosition(position),
    maximumPlies,
  );
}

/**
 * 攻方の手番の局面の作意。最短の詰みがちょうど `plies` 手でなければ `RangeError` を投げる。
 * `search` を渡すと、同じ局面を調べた置換表を使い回す。合駒を逃れに数えない `search` では、玉方の合駒を応手に含めない。
 */
export function solveTsumeShogiMainLine(
  position: TsumeShogiPosition,
  plies: number,
  search: TsumeShogiMateSearch = new TsumeShogiMateSearch(),
): TsumeShogiMainLine {
  const state = new TsumeShogiSearchPosition(position);
  if (
    state.sideToMove !== "attacker" ||
    search.findShortestMate(state, plies) !== plies
  ) {
    throw new RangeError(
      `最短 ${plies} 手で詰む攻方の手番の局面ではありません`,
    );
  }
  const evaluation = new MainLineSolver(search).evaluateAttacker(state, plies);
  return {
    moves: evaluation.moves.map(toTsumeShogiMove),
    attackerTurns: evaluation.attackerTurns,
    defenderTurns: evaluation.defenderTurns,
    leftoverAttackerPieceCount: evaluation.leftoverAttackerPieceCount,
    hasDefenderInterposition: evaluation.moves.some(
      function isDefenderInterposition(move, index) {
        return index % 2 === 1 && isTsumeShogiInterposition(move);
      },
    ),
  };
}

class MainLineSolver {
  readonly #search: TsumeShogiMateSearch;

  constructor(search: TsumeShogiMateSearch) {
    this.#search = search;
  }

  /** 攻方の手番で、最短の詰みがちょうど `plies` 手の局面。 */
  evaluateAttacker(state: TsumeShogiSearchPosition, plies: number): Evaluation {
    let best: { check: TsumeShogiSearchMove; evaluation: Evaluation } | null =
      null;
    let matingCheckCount = 0;
    for (const check of state.listAttackerChecks()) {
      state.play(check);
      if (this.#search.isMateWithin(state, plies - 1)) {
        matingCheckCount += 1;
        const evaluation = this.evaluateDefender(state, plies - 1);
        if (
          best === null ||
          evaluation.leftoverAttackerPieceCount <
            best.evaluation.leftoverAttackerPieceCount
        ) {
          best = { check, evaluation };
        }
      }
      state.undo(check);
    }
    if (best === null) {
      throw new Error(`${plies} 手以内に詰む王手が見つかりません`);
    }
    return {
      moves: [best.check, ...best.evaluation.moves],
      attackerTurns: [{ matingCheckCount }, ...best.evaluation.attackerTurns],
      defenderTurns: best.evaluation.defenderTurns,
      leftoverAttackerPieceCount: best.evaluation.leftoverAttackerPieceCount,
    };
  }

  /** 玉方の手番で、`plies` 手以内に必ず詰み、それより2手短くは詰まない局面。 */
  evaluateDefender(state: TsumeShogiSearchPosition, plies: number): Evaluation {
    const responses = state
      .listDefenderResponses()
      .filter(
        (response) =>
          this.#search.interpositionRule === "counted" ||
          !isTsumeShogiInterposition(response),
      );
    if (responses.length === 0) {
      return {
        moves: [],
        attackerTurns: [],
        defenderTurns: [],
        leftoverAttackerPieceCount: state.attackerHandPieceCount,
      };
    }
    const longest = responses.filter((response) => {
      state.play(response);
      const mateLength = this.#search.findShortestMate(state, plies - 1);
      state.undo(response);
      if (mateLength === null) {
        throw new Error(`${plies} 手以内に詰まない応手があります`);
      }
      return mateLength === plies - 1;
    });
    const evaluated = longest.map((response) => {
      state.play(response);
      const evaluation = this.evaluateAttacker(state, plies - 1);
      state.undo(response);
      return { response, evaluation };
    });
    const fewestLeftover = Math.min(
      ...evaluated.map(function leftoverOf({ evaluation }) {
        return evaluation.leftoverAttackerPieceCount;
      }),
    );
    const tied = evaluated.filter(function hasFewestLeftover({ evaluation }) {
      return evaluation.leftoverAttackerPieceCount === fewestLeftover;
    });
    const chosen =
      tied.find(function isNotInterposition({ response }) {
        return !isTsumeShogiInterposition(response);
      }) ?? tied[0]!;
    return {
      moves: [chosen.response, ...chosen.evaluation.moves],
      attackerTurns: chosen.evaluation.attackerTurns,
      defenderTurns: [
        {
          responseCount: responses.length,
          longestResponseCount: longest.length,
          leftoverTiedResponseCount: tied.length,
        },
        ...chosen.evaluation.defenderTurns,
      ],
      leftoverAttackerPieceCount: fewestLeftover,
    };
  }
}
