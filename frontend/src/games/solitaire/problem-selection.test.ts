import { createProblemId } from "@pa-zzle/shared/problem-id";
import {
  listSolitairePoolEntries,
  listSolitairePoolProblemIds,
  restoreSolitairePoolEntry,
} from "@/games/solitaire/problem/problem-pool";
import {
  canSelectSolitaireProblemById,
  selectSolitaireProblemById,
} from "@/games/solitaire/problem-selection";

describe("selectSolitaireProblemById", () => {
  const selected = restoreSolitairePoolEntry(listSolitairePoolEntries("4")[0]!);
  const problemId = createProblemId(selected.identity);

  test("選んだ問題の問題 ID で同じ問題を引くこと", () => {
    const found = selectSolitaireProblemById("4", problemId);

    expect(found).toEqual(selected);
  });

  test("別の難易度では同じ問題 ID の問題を引かないこと", () => {
    const found = selectSolitaireProblemById("5", problemId);

    expect(found).toBeNull();
  });
});

describe("canSelectSolitaireProblemById", () => {
  const cases = [
    ["問題集の問題 ID", listSolitairePoolProblemIds("2")[0]!, true],
    ["問題集に無い問題 ID", "0000000000", false],
  ] as const;

  test.each(cases)("%s を引けるかを返すこと", (_, problemId, expected) => {
    const selectable = canSelectSolitaireProblemById("2", problemId);

    expect(selectable).toBe(expected);
  });
});
