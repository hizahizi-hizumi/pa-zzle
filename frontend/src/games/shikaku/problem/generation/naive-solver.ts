import { type ProblemRandom, pickProblemValue } from "@/games/problem-seed";
import {
  applyShikakuBasicReading,
  type ShikakuBasicReadings,
} from "@/games/shikaku/problem/generation/basic-reading";
import {
  hasPlacementCell,
  isEveryCellReachable,
  placeShikakuRectangle,
  type ShikakuReadingBoard,
  type ShikakuReadingState,
} from "@/games/shikaku/problem/generation/reading-board";

/**
 * 素朴な解き方。どれも、置けない数字か、どの四角でも埋められない空きマスができたら、最後に当てずっぽうで置いた四角を戻す。
 * 答えと合っているかは見えない。
 * - `random`: 無作為の数字に、数に合う四角を無作為に置く。
 * - `corner`: 左上の空きマスから順に、そこを埋められる四角を置く。
 * - `single-placement`・`must-cover`・`sole-reach`・`basic`: その読み（`basic` は基本の読み全部）で進め、
 *   止まったら置き方の最も少ない数字に当てずっぽうで置く。
 * - `short-memory`: `basic` と同じだが、絞り込みを2回分までしか覚えられず、四角を置くたびに忘れる。
 */
export const shikakuNaiveStrategies = [
  "random",
  "corner",
  "single-placement",
  "must-cover",
  "sole-reach",
  "short-memory",
  "basic",
] as const;

export type ShikakuNaiveStrategy = (typeof shikakuNaiveStrategies)[number];

export type ShikakuNaivePlayResult = {
  solved: boolean;
  placementCount: number;
  undoCount: number;
};

const allReadings: ShikakuBasicReadings = { mustCover: true, soleReach: true };

const readingsByStrategy = {
  random: null,
  corner: null,
  "single-placement": { mustCover: false, soleReach: false },
  "must-cover": { mustCover: true, soleReach: false },
  "sole-reach": { mustCover: false, soleReach: true },
  "short-memory": allReadings,
  basic: allReadings,
} as const satisfies Record<ShikakuNaiveStrategy, ShikakuBasicReadings | null>;

const rememberedReadingCount = 2;

// 置いて戻すことだけを繰り返す道筋を打ち切る、置いた回数の上限に対する倍率。
const operationBudgetFactor = 4;

type Play = {
  state: ShikakuReadingState;
  placedClues: ReadonlySet<number>;
};

type Option = { clueIndex: number; placementId: number };

export function playShikakuNaively(
  board: ShikakuReadingBoard,
  strategy: ShikakuNaiveStrategy,
  random: ProblemRandom,
  placementBudget: number,
): ShikakuNaivePlayResult {
  const clueIndices = board.initialState.map((_, clueIndex) => clueIndex);
  const readings = readingsByStrategy[strategy];
  const guesses: (Play & Option)[] = [];
  let placementCount = 0;
  let undoCount = 0;

  function listNewlyDecidedClues({
    state,
    placedClues,
  }: Play): readonly number[] {
    return clueIndices.filter(
      (clueIndex) =>
        state[clueIndex]?.length === 1 && !placedClues.has(clueIndex),
    );
  }

  function advanceFully(
    play: Play,
    usedReadings: ShikakuBasicReadings,
  ): Play | null {
    let { state } = play;
    const placedClues = new Set(play.placedClues);
    while (true) {
      for (const clueIndex of listNewlyDecidedClues({ state, placedClues })) {
        placedClues.add(clueIndex);
        placementCount += 1;
      }
      const next = applyShikakuBasicReading(board, state, usedReadings);
      if (next === state) {
        return { state, placedClues };
      }
      if (!next) {
        return null;
      }
      state = next;
    }
  }

  function advanceWithShortMemory(play: Play): Play | null {
    let { state } = play;
    const placedClues = new Set(play.placedClues);
    while (true) {
      let remembered = state;
      let decided = listNewlyDecidedClues({ state: remembered, placedClues });
      for (
        let round = 0;
        round < rememberedReadingCount && decided.length === 0;
        round += 1
      ) {
        const next = applyShikakuBasicReading(board, remembered, allReadings);
        if (!next) {
          return null;
        }
        if (next === remembered) {
          break;
        }
        remembered = next;
        decided = listNewlyDecidedClues({ state: remembered, placedClues });
      }
      if (decided.length === 0) {
        return { state, placedClues };
      }
      for (const clueIndex of decided) {
        const [placementId = 0] = remembered[clueIndex] ?? [];
        placedClues.add(clueIndex);
        placementCount += 1;
        state = placeShikakuRectangle(board, state, clueIndex, placementId);
      }
      if (state.some(({ length }) => length === 0)) {
        return null;
      }
    }
  }

  function advance(play: Play): Play | null {
    const advanced =
      strategy === "short-memory"
        ? advanceWithShortMemory(play)
        : readings
          ? advanceFully(play, readings)
          : play;
    return advanced?.state.every(({ length }) => length > 0) &&
      isEveryCellReachable(board, advanced.state)
      ? advanced
      : null;
  }

  function findFirstEmptyCell({ state, placedClues }: Play): number {
    const placedIds = [...placedClues].flatMap(
      (clueIndex) => state[clueIndex] ?? [],
    );
    for (let cellIndex = 0; cellIndex < board.cellCount; cellIndex += 1) {
      if (!placedIds.some((id) => hasPlacementCell(board, id, cellIndex))) {
        return cellIndex;
      }
    }
    throw new Error("Unfinished Shikaku play must have an empty cell");
  }

  function pickGuess(play: Play): Option {
    const openClues = clueIndices.filter(
      (clueIndex) => !play.placedClues.has(clueIndex),
    );
    function listOptions(clues: readonly number[]): Option[] {
      return clues.flatMap((clueIndex) =>
        (play.state[clueIndex] ?? []).map((placementId) => ({
          clueIndex,
          placementId,
        })),
      );
    }

    switch (strategy) {
      case "random":
        return pickProblemValue(
          listOptions([pickProblemValue(openClues, random)]),
          random,
        );
      case "corner": {
        const emptyCell = findFirstEmptyCell(play);
        return pickProblemValue(
          listOptions(openClues).filter(({ placementId }) =>
            hasPlacementCell(board, placementId, emptyCell),
          ),
          random,
        );
      }
      default: {
        const counts = openClues.map(
          (clueIndex) => play.state[clueIndex]?.length ?? 0,
        );
        const fewest = Math.min(...counts);
        const candidates = openClues.filter(
          (_, position) => counts[position] === fewest,
        );
        return pickProblemValue(
          listOptions([pickProblemValue(candidates, random)]),
          random,
        );
      }
    }
  }

  function fail(): ShikakuNaivePlayResult {
    return { solved: false, placementCount, undoCount };
  }

  let play = advance({ state: board.initialState, placedClues: new Set() });
  while (true) {
    while (!play) {
      const guess = guesses.pop();
      if (!guess) {
        return fail();
      }
      undoCount += 1;
      if (
        placementCount + undoCount >=
        operationBudgetFactor * placementBudget
      ) {
        return fail();
      }
      const state = guess.state.map((placementIds, clueIndex) =>
        clueIndex === guess.clueIndex
          ? placementIds.filter((id) => id !== guess.placementId)
          : placementIds,
      );
      play = advance({ state, placedClues: guess.placedClues });
    }
    if (play.placedClues.size === clueIndices.length) {
      return { solved: true, placementCount, undoCount };
    }
    if (placementCount >= placementBudget) {
      return fail();
    }
    const option = pickGuess(play);
    guesses.push({ ...play, ...option });
    placementCount += 1;
    play = advance({
      state: placeShikakuRectangle(
        board,
        play.state,
        option.clueIndex,
        option.placementId,
      ),
      placedClues: new Set(play.placedClues).add(option.clueIndex),
    });
  }
}
