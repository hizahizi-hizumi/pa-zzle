import type { Make24Selection } from "@/games/make-24/play/press";
import { make24Operators } from "@/games/make-24/puzzle/operator";
import type { Make24Combination } from "@/games/make-24/puzzle/transitions";
import type { Make24KeyTarget } from "@/games/make-24/ui/board/keyboard-input";

/** `combination` の手を打つのに、今の選びから次に押す所。先に選びを外さないと打てないときは `null` を返す。 */
export function findMake24NextTarget(
  { firstIndex, operator, secondIndex }: Make24Combination,
  selection: Make24Selection | null,
): Make24KeyTarget | null {
  if (selection?.cardIndex === firstIndex) {
    return selection.operator === operator
      ? { kind: "card", index: secondIndex }
      : { kind: "operator", index: make24Operators.indexOf(operator) };
  }
  // 別の数と記号を選んだまま数を押すと、見せる手と違う計算になる。
  return selection?.operator ? null : { kind: "card", index: firstIndex };
}
