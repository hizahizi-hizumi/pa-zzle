import {
  createProblemSeededRandom,
  type ProblemRandom,
  type ProblemSeed,
} from "@/games/problem-seed";
import type { ShuttleParkingProblem } from "@/games/shuttle-parking/problem/problem";
import {
  type SearchState,
  StateGame,
} from "@/games/shuttle-parking/puzzle/state-game";

const MAXIMUM_PLAYS = 40;
/** 手詰まりになる割合が90%の問題で、これを超えて解けることは100問に2問より少ない。 */
const MAXIMUM_CLEARS = 8;

/** `guarded-exit.ts` と同じ決まりで、出した後に次の車も出せるか。 */
function isPlayable(
  game: StateGame,
  state: SearchState,
  bayCount: number,
): boolean {
  if (game.isCleared(state)) return true;
  return game.listExitableCarIds(state).some((carId) => {
    const next = game.exit(state, carId);
    return game.isCleared(next) || next.waiting.length < bayCount;
  });
}

/** 難易度の分析の「自然な手」で1回遊び、解けたか。 */
function playNaturally(
  problem: ShuttleParkingProblem,
  game: StateGame,
  random: ProblemRandom,
): boolean {
  let state = game.start;
  while (!game.isCleared(state)) {
    const headColor = problem.passengers[state.boardedCount];
    const candidates = game.listExitableCarIds(state);
    let next: SearchState | undefined;
    while (next === undefined && candidates.length > 0) {
      const matching = candidates.filter(
        (carId) => problem.lot.cars[carId]!.color === headColor,
      );
      const choices = matching.length > 0 ? matching : candidates;
      const carId = choices[Math.floor(random() * choices.length)]!;
      const exited = game.exit(state, carId);
      if (isPlayable(game, exited, problem.bayCount)) next = exited;
      else candidates.splice(candidates.indexOf(carId), 1);
    }
    if (next === undefined) return false;
    state = next;
  }
  return true;
}

/**
 * 自然な手で手詰まりになる割合が、明らかに90%より低いか。
 * 全部の盤面をたどる分析は遅いので、その前に易しい候補を落とすために使う。
 */
export function isNaturalPlayOftenCleared(
  problem: ShuttleParkingProblem,
  seed: ProblemSeed,
): boolean {
  const game = new StateGame(problem);
  const random = createProblemSeededRandom(`${seed}:natural-play`);
  let clears = 0;
  for (let play = 0; play < MAXIMUM_PLAYS; play += 1) {
    if (playNaturally(problem, game, random)) clears += 1;
    if (clears > MAXIMUM_CLEARS) return true;
  }
  return false;
}
