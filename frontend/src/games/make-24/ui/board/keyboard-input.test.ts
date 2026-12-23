import {
  createMake24Card,
  createMake24Cards,
  type Make24Cards,
} from "@/games/make-24/puzzle/cards";
import { combineMake24Cards } from "@/games/make-24/puzzle/transitions";
import {
  findMake24ArrowTarget,
  findMake24CardByDigitKey,
  type Make24ArrowKey,
  type Make24KeyTarget,
} from "@/games/make-24/ui/board/keyboard-input";

const card = createMake24Card(7);
const full = [card, card, card, card];
/** 左上と右下だけに札が残る盤面。 */
const diagonal = [card, null, null, card];
const lowerRight = [null, null, null, card];

function toCard(index: number): Make24KeyTarget {
  return { kind: "card", index };
}

function toOperator(index: number): Make24KeyTarget {
  return { kind: "operator", index };
}

describe("findMake24ArrowTarget", () => {
  const cases = [
    ["盤面の外からは最初の札へ移る", lowerRight, null, "ArrowRight", toCard(3)],
    ["横の札へ移る", full, toCard(0), "ArrowRight", toCard(1)],
    ["札の無い横へは移らない", diagonal, toCard(0), "ArrowRight", null],
    ["右端の先へは移らない", full, toCard(1), "ArrowRight", null],
    ["左端の先へは移らない", full, toCard(2), "ArrowLeft", null],
    ["同じ列の下の札へ移る", full, toCard(1), "ArrowDown", toCard(3)],
    [
      "同じ列に札が無ければ、その段の別の札へ移る",
      diagonal,
      toCard(0),
      "ArrowDown",
      toCard(3),
    ],
    [
      "いちばん下の札からは記号へ移る",
      full,
      toCard(3),
      "ArrowDown",
      toOperator(2),
    ],
    [
      "下の段に札が無ければ記号へ移る",
      [card, null, null, null],
      toCard(0),
      "ArrowDown",
      toOperator(0),
    ],
    ["いちばん上の札の上へは移らない", full, toCard(0), "ArrowUp", null],
    ["隣の記号へ移る", full, toOperator(1), "ArrowRight", toOperator(2)],
    ["最後の記号の先へは移らない", full, toOperator(3), "ArrowRight", null],
    ["記号の下へは移らない", full, toOperator(1), "ArrowDown", null],
    ["記号から近い列の札へ戻る", full, toOperator(3), "ArrowUp", toCard(3)],
    [
      "記号から、札の無い段を飛ばして戻る",
      [card, null, null, null],
      toOperator(3),
      "ArrowUp",
      toCard(0),
    ],
  ] as const satisfies readonly (readonly [
    string,
    Make24Cards,
    Make24KeyTarget | null,
    Make24ArrowKey,
    Make24KeyTarget | null,
  ])[];

  test.each(cases)("%s こと", (_, cards, from, key, expected) => {
    const target = findMake24ArrowTarget(cards, from, key);

    expect(target).toEqual(expected);
  });
});

describe("findMake24CardByDigitKey", () => {
  const cards = createMake24Cards([1, 5, 5, 12]);
  const fraction = combineMake24Cards(createMake24Cards([1, 2, 7, 9]), {
    firstIndex: 0,
    operator: "divide",
    secondIndex: 1,
  });
  const fractionCards = fraction.status === "combined" ? fraction.cards : [];
  const cases = [
    ["その値の札が1つなら、その場所を返す", cards, "1", 0],
    ["0の札も選べる", [null, createMake24Card(0)], "0", 1],
    ["同じ値の札が2つあれば選ばない", cards, "5", null],
    ["その値の札が無ければ選ばない", cards, "7", null],
    ["2けたの札は、先頭の数字では選ばない", [createMake24Card(12)], "1", null],
    ["分数の札は、分子の数字では選ばない", fractionCards, "1", null],
    ["数字でないキーでは選ばない", cards, " ", null],
  ] as const satisfies readonly (readonly [
    string,
    Make24Cards,
    string,
    number | null,
  ])[];

  test.each(cases)("%s こと", (_, cards, key, expected) => {
    const cardIndex = findMake24CardByDigitKey(cards, key);

    expect(cardIndex).toBe(expected);
  });
});
