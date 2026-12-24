import {
  listMake24Ways,
  type Make24Way,
} from "@/games/make-24/problem/generation/answer-ways";
import {
  canReachMake24Target,
  createMake24Board,
  listMake24NextBoards,
} from "@/games/make-24/problem/generation/board-search";
import { findEasiestMake24Way } from "@/games/make-24/problem/generation/easiest-way";
import { listMake24ChildNodes } from "@/games/make-24/problem/generation/form-stage";
import { countMake24WrittenTokens } from "@/games/make-24/problem/generation/written-formula";
import type {
  Make24FirstCalculationCounts,
  Make24FormStage,
  Make24Problem,
  Make24WrittenTokenCount,
} from "@/games/make-24/problem/problem";
import { MAKE_24_TARGET } from "@/games/make-24/puzzle/rules";

/**
 * - `addsUpToTarget`: 4つを全部足すと24になる。
 * - `cancelsDownToTwoNumbers`: 2つの数だけで24になり、残りの2つは打ち消し合うだけの作り方がある。
 */
export type Make24DifficultyFeatures = Make24FirstCalculationCounts & {
  formStage: Make24FormStage;
  writtenTokenCount: Make24WrittenTokenCount;
  addsUpToTarget: boolean;
  cancelsDownToTwoNumbers: boolean;
};

/** 作り方を全部数えられるので、24を作れる問題はすべて評価できる。`invalid` は、24を作れない問題。 */
export type Make24DifficultyAnalysis =
  | { status: "invalid" }
  | { status: "analyzed"; features: Make24DifficultyFeatures };

function usesOnlyTwoNumbers({ node, idleParts }: Make24Way): boolean {
  const children = listMake24ChildNodes(node);
  return (
    idleParts.length > 0 &&
    children.length <= 2 &&
    children.every(({ kind }) => kind === "number")
  );
}

/** 24になる作り方の全部と最初の計算の数から、難易度の判定に使う特徴をまとめる。 */
export function summarizeMake24Ways(
  numbers: readonly number[],
  ways: readonly Make24Way[],
  firstCalculationCounts: Make24FirstCalculationCounts,
): Make24DifficultyAnalysis {
  const easiest = findEasiestMake24Way(ways);
  if (!easiest) {
    return { status: "invalid" };
  }
  return {
    status: "analyzed",
    features: {
      ...firstCalculationCounts,
      formStage: easiest.formStage,
      writtenTokenCount: countMake24WrittenTokens(easiest.way),
      addsUpToTarget:
        numbers.reduce((sum, number) => sum + number, 0) === MAKE_24_TARGET,
      cancelsDownToTwoNumbers: ways.some(usesOnlyTwoNumbers),
    },
  };
}

export function analyzeMake24Difficulty({
  numbers,
}: Make24Problem): Make24DifficultyAnalysis {
  const firstBoards = listMake24NextBoards(createMake24Board(numbers));
  return summarizeMake24Ways(numbers, listMake24Ways(numbers), {
    reachableFirstCalculationCount:
      firstBoards.filter(canReachMake24Target).length,
    firstCalculationCount: firstBoards.length,
  });
}
