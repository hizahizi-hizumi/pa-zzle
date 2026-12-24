import type {
  Make24Way,
  Make24WayNode,
} from "@/games/make-24/problem/generation/answer-ways";
import {
  listMake24ChildNodes,
  listMake24NodesWithin,
} from "@/games/make-24/problem/generation/form-stage";
import type { Make24WrittenTokenCount } from "@/games/make-24/problem/problem";
import { MAKE_24_CARD_COUNT } from "@/games/make-24/puzzle/cards";

const operatorCount = MAKE_24_CARD_COUNT - 1;

/** 掛ける・割る相手が足し引きの式のときだけ、かっこが要る。 */
function countParenthesizedParts(node: Make24WayNode): number {
  return listMake24NodesWithin(node)
    .filter(({ kind }) => kind === "product")
    .flatMap(listMake24ChildNodes)
    .filter(({ kind }) => kind === "sum").length;
}

/** 作り方を、要るかっこだけを付けて式に書くときの、数・記号・かっこの数。 */
export function countMake24WrittenTokens({
  node,
  idleParts,
}: Make24Way): Make24WrittenTokenCount {
  const pairCount =
    countParenthesizedParts(node) +
    idleParts.reduce(
      (count, part) =>
        count +
        countParenthesizedParts(part.node) +
        (part.kind === "one" && part.node.kind === "sum" ? 1 : 0),
      0,
    );
  return (MAKE_24_CARD_COUNT +
    operatorCount +
    pairCount * 2) as Make24WrittenTokenCount;
}
