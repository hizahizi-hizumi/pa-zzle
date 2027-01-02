import { solvedBoards } from "@/games/tangram/puzzle/board.test-support";
import { parseTangramOutline } from "@/games/tangram/puzzle/notation";
import {
  describeSilhouette,
  looksAlike,
  measureLikeness,
} from "./silhouette-likeness";

const cat = describeSilhouette(solvedBoards.cat.board.outline);
/** `cat` を左右に裏返した影。 */
const mirroredCat = describeSilhouette(
  parseTangramOutline("0,3 1,4 3,4 4,3 3,2 3,0 4,1 5,0 5,6 1,6 0,5"),
);
const square = describeSilhouette(solvedBoards.square.board.outline);

describe("measureLikeness", () => {
  test("裏返すと重なる影を、ほぼ 1 と測ること", () => {
    const likeness = measureLikeness(cat, mirroredCat);

    expect(likeness).toBeGreaterThan(0.95);
  });

  test("渡す順を替えても、同じ値になること", () => {
    const likenesses = [
      measureLikeness(cat, square),
      measureLikeness(square, cat),
    ];

    expect(likenesses[0]).toBe(likenesses[1]);
  });
});

describe("looksAlike", () => {
  const bat = describeSilhouette(solvedBoards.bat.board.outline);
  const cases = [
    ["裏返すと重なる影", mirroredCat, true],
    ["重ならず、6枚の形も違う影", square, false],
  ] as const;

  test.each(cases)("%sを判定すること", (_, other, expected) => {
    const alike = looksAlike(cat, other, 0.9);

    expect(alike).toBe(expected);
  });

  test("1枚を除いた形が同じ影を、重なりによらず似ているとみなすこと", () => {
    const alike = looksAlike(bat, bat, Number.POSITIVE_INFINITY);

    expect(alike).toBe(true);
  });
});
