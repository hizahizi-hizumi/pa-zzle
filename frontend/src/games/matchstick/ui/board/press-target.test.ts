import {
  listMatchstickSticks,
  type MatchstickPlace,
  matchstickDigitSlots,
  matchstickOperatorSlots,
} from "@/games/matchstick/puzzle/board";
import { createMatchstickBoard } from "@/games/matchstick/puzzle/equation";
import { listMatchstickDestinations } from "@/games/matchstick/puzzle/moves";
import {
  getPlacePose,
  listPlacedSticks,
} from "@/games/matchstick/ui/board/board-geometry";
import {
  findDropPlace,
  findLiftedPress,
  findPressedStick,
} from "@/games/matchstick/ui/board/press-target";

const board = createMatchstickBoard("8-1=2");
const pixelsPerUnit = 40;

function digitPlace(
  cellIndex: number,
  slot: (typeof matchstickDigitSlots)[number],
): MatchstickPlace {
  return { cellIndex, slot: matchstickDigitSlots.indexOf(slot) };
}

function operatorPlace(
  cellIndex: number,
  slot: (typeof matchstickOperatorSlots)[number],
): MatchstickPlace {
  return { cellIndex, slot: matchstickOperatorSlots.indexOf(slot) };
}

const eightTop = digitPlace(0, "top");
const equalsStick = operatorPlace(3, "parallel");

describe("findPressedStick", () => {
  test("「＝」のほかの棒の真ん中を押すと、どれもその棒を選ぶこと", () => {
    const sticks = listMatchstickSticks(board).filter(
      ({ cellIndex }) => cellIndex !== 3,
    );

    const pressed = sticks.map((stick) =>
      findPressedStick(board, getPlacePose(board, stick), pixelsPerUnit),
    );

    expect(pressed).toEqual(sticks);
  });

  test("「＝」と「＋」は、どちらの棒を押しても、持てる1本を選ぶこと", () => {
    const signs = createMatchstickBoard("1+1=1");

    const pressed = listPlacedSticks(signs)
      .filter(({ place }) => signs[place.cellIndex]?.kind === "operator")
      .map(({ pose }) => findPressedStick(signs, pose, pixelsPerUnit));

    expect(pressed).toEqual([
      operatorPlace(1, "vertical"),
      operatorPlace(1, "vertical"),
      operatorPlace(3, "parallel"),
      operatorPlace(3, "parallel"),
    ]);
  });

  const distanceCases = [
    ["24px まで離れた所は受ける", 24, eightTop],
    ["それより離れた所は受けない", 25, null],
  ] as const;

  test.each(distanceCases)("%sこと", (_, distancePx, expected) => {
    const { x, y } = getPlacePose(board, eightTop);

    const pressed = findPressedStick(
      board,
      { x, y: y - distancePx / pixelsPerUnit },
      pixelsPerUnit,
    );

    expect(pressed).toEqual(expected);
  });
});

describe("findLiftedPress", () => {
  test("置ける場所の真ん中を押すと、持ち上げる前の場所のほかは、そこに置くこと", () => {
    const places = listMatchstickDestinations(board, eightTop).filter(
      ({ cellIndex, slot }) =>
        cellIndex !== eightTop.cellIndex || slot !== eightTop.slot,
    );

    const presses = places.map((place) =>
      findLiftedPress(
        board,
        eightTop,
        getPlacePose(board, place),
        pixelsPerUnit,
      ),
    );

    expect(presses).toEqual(places.map((place) => ({ kind: "place", place })));
  });

  const minus = getPlacePose(board, operatorPlace(1, "center"));
  const twoUpperRight = getPlacePose(board, digitPlace(4, "upper-right"));
  const twoUpperLeft = getPlacePose(board, digitPlace(4, "upper-left"));
  const twoMiddleX = (twoUpperLeft.x + twoUpperRight.x) / 2;
  const pressCases = [
    [
      "持ち上げる前の場所を押すと、棒を放す",
      getPlacePose(board, eightTop),
      { kind: "release" },
    ],
    [
      "どの棒と置き場所からも遠い所を押すと、棒を放す",
      { x: 3, y: 5 },
      { kind: "release" },
    ],
    [
      "「−」の下の方を押すと、「＝」になる場所に置く",
      { x: minus.x, y: minus.y + 0.45 },
      { kind: "place", place: operatorPlace(1, "parallel") },
    ],
    [
      "「−」の下の方でも上寄りを押すと、「＋」になる場所に置く",
      { x: minus.x, y: minus.y + 0.35 },
      { kind: "place", place: operatorPlace(1, "vertical") },
    ],
    [
      "ほかの棒の真ん中を押すと、その棒に持ち替える",
      twoUpperRight,
      { kind: "switch", stick: digitPlace(4, "upper-right") },
    ],
    [
      "ほかの棒の方が 2px だけ近い所を押すと、置き場所に置く",
      { x: twoMiddleX + 1 / pixelsPerUnit, y: twoUpperLeft.y },
      { kind: "place", place: digitPlace(4, "upper-left") },
    ],
  ] as const;

  test.each(pressCases)("%sこと", (_, point, expected) => {
    const press = findLiftedPress(board, eightTop, point, pixelsPerUnit);

    expect(press).toEqual(expected);
  });

  test("「＝」から持った棒は、残った棒を真ん中に寄せた「−」の、上にも下にも置けること", () => {
    const signX = getPlacePose(board, equalsStick).x;

    const presses = [1, 1.8].map((y) =>
      findLiftedPress(board, equalsStick, { x: signX, y }, pixelsPerUnit),
    );

    expect(presses).toEqual([
      { kind: "place", place: operatorPlace(3, "vertical") },
      { kind: "release" },
    ]);
  });
});

describe("findDropPlace", () => {
  const dropCases = [
    ["置き場所の近くでは、その場所", digitPlace(2, "top")],
    ["持ち上げる前の場所の近くでは、その場所", eightTop],
  ] as const;

  test.each(dropCases)("%sを返すこと", (_, place) => {
    const { x, y } = getPlacePose(board, place);

    const dropPlace = findDropPlace(
      board,
      eightTop,
      { x: x + 0.1, y: y - 0.2 },
      pixelsPerUnit,
    );

    expect(dropPlace).toEqual(place);
  });
});
