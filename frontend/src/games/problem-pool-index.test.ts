import { createProblemId } from "@pa-zzle/shared/problem-id";
import { createProblemPoolIndex } from "@/games/problem-pool-index";

describe("createProblemPoolIndex", () => {
  type Entry = readonly [seed: string];
  const levels: Record<"1" | "2", readonly Entry[]> = {
    "1": [["a"], ["b"]],
    "2": [["c"]],
  };
  const { findPositionById: findPosition, listProblemIds } =
    createProblemPoolIndex(levels, ([seed]) => ({ seed }));
  const secondEntryId = createProblemId({ seed: "b" });
  const firstEntryId = createProblemId({ seed: "a" });
  const unknownEntryId = createProblemId({ seed: "z" });

  test("難易度と問題IDから項目と並び順を引けること", () => {
    const position = findPosition("1", secondEntryId);

    expect(position).toEqual({ entry: ["b"], entryIndex: 1 });
  });

  test("別の難易度の問題IDでは引けないこと", () => {
    const position = findPosition("2", secondEntryId);

    expect(position).toBeNull();
  });

  test("問題集に無い問題IDでは引けないこと", () => {
    const position = findPosition("1", unknownEntryId);

    expect(position).toBeNull();
  });

  test("難易度の全問の問題IDを問題集の並び順で返すこと", () => {
    const problemIds = listProblemIds("1");

    expect(problemIds).toEqual([firstEntryId, secondEntryId]);
  });
});
