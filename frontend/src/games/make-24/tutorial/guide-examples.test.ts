import { difficultyLevels } from "@/games/difficulty";
import { createMake24ProblemIdentity } from "@/games/make-24/problem/problem";
import {
  listMake24PoolEntries,
  toMake24PoolIdentity,
} from "@/games/make-24/problem/problem-pool";
import { make24GuideExampleProblems } from "@/games/make-24/tutorial/guide-examples";

test("作り方を見せる遊び方とチュートリアルの例が、問題集に入っていないこと", () => {
  const pooledSeeds = new Set(
    difficultyLevels
      .flatMap(({ id }) => listMake24PoolEntries(id))
      .map((entry) => toMake24PoolIdentity(entry).seed),
  );

  const included = Object.values(make24GuideExampleProblems)
    .map((problem) => createMake24ProblemIdentity(problem).seed)
    .filter((seed) => pooledSeeds.has(seed));

  expect(included).toEqual([]);
});
