import {
  listMatchstickSticks,
  type MatchstickBoard,
  type MatchstickPlace,
  matchstickDigitSlots,
  matchstickOperatorSlots,
} from "@/games/matchstick/puzzle/board";
import { createMatchstickBoard } from "@/games/matchstick/puzzle/equation";
import {
  listMatchstickDestinations,
  moveMatchstick,
} from "@/games/matchstick/puzzle/moves";
import {
  getPlacePose,
  type MatchstickScene,
} from "@/games/matchstick/ui/board/board-geometry";
import {
  findDropPlace,
  findLiftedPress,
  findPressedStick,
} from "@/games/matchstick/ui/board/press-target";

function createScene(
  board: MatchstickBoard,
  liftedStick: MatchstickPlace | null = null,
): MatchstickScene {
  return { startBoard: board, board, liftedStick };
}

const board = createMatchstickBoard("8-1=2");
const scene = createScene(board);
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

function getPose(place: MatchstickPlace) {
  return getPlacePose(scene, place);
}

const eightTop = digitPlace(0, "top");

describe("findPressedStick", () => {
  test("棒の真ん中を押すと、どれもその棒を選ぶこと", () => {
    const sticks = listMatchstickSticks(board);

    const pressed = sticks.map((stick) =>
      findPressedStick(scene, getPose(stick), pixelsPerUnit),
    );

    expect(pressed).toEqual(sticks);
  });

  test("「＋」は、横の棒の端を押しても、縦の棒を選ぶこと", () => {
    const plus = createMatchstickBoard("1+1=1");
    const { x, y } = getPlacePose(
      createScene(plus),
      operatorPlace(1, "center"),
    );

    const pressed = findPressedStick(
      createScene(plus),
      { x: x + 0.4, y },
      pixelsPerUnit,
    );

    expect(pressed).toEqual(operatorPlace(1, "vertical"));
  });

  const distanceCases = [
    ["24px まで離れた所は受ける", 24, eightTop],
    ["それより離れた所は受けない", 25, null],
  ] as const;

  test.each(distanceCases)("%sこと", (_, distancePx, expected) => {
    const { x, y } = getPose(eightTop);

    const pressed = findPressedStick(
      scene,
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
      findLiftedPress(scene, eightTop, getPose(place), pixelsPerUnit),
    );

    expect(presses).toEqual(places.map((place) => ({ kind: "place", place })));
  });

  const twoUpperRight = getPose(digitPlace(4, "upper-right"));
  const twoUpperLeft = getPose(digitPlace(4, "upper-left"));
  const twoMiddleX = (twoUpperLeft.x + twoUpperRight.x) / 2;
  const pressCases = [
    [
      "持ち上げる前の場所を押すと、棒を放す",
      getPose(eightTop),
      { kind: "release" },
    ],
    [
      "どの棒と置き場所からも遠い所を押すと、棒を放す",
      { x: 3, y: 5 },
      { kind: "release" },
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
    const press = findLiftedPress(scene, eightTop, point, pixelsPerUnit);

    expect(press).toEqual(expected);
  });
});

describe("記号の字を押した場合", () => {
  const smallestDigitWidthPx = 36;
  const plusEquation = createMatchstickBoard("8+1=2");
  const pressedHeights = Array.from({ length: 41 }, (_, index) => index / 20);

  /** 字の中を、上から下まで細かく押す。 */
  function listCellPoints(cellIndex: number) {
    const { x } = getPose(operatorPlace(cellIndex, "center"));
    return pressedHeights.map((y) => ({ x, y }));
  }

  test("「−」に棒を足した後、置くときに押した所をもう一度押すと、足した棒を持つこと", () => {
    const pressedAgain = listCellPoints(1).map((point) => {
      const press = findLiftedPress(
        scene,
        eightTop,
        point,
        smallestDigitWidthPx,
      );
      const destination = press.kind === "place" ? press.place : eightTop;
      const placed = moveMatchstick(
        { startBoard: board, moveLimit: 1 },
        board,
        eightTop,
        destination,
      );
      return [
        destination,
        findPressedStick(
          { ...scene, board: placed },
          point,
          smallestDigitWidthPx,
        ),
      ];
    });

    expect(pressedAgain.length).toBe(pressedHeights.length);
    expect(pressedAgain.map(([, stick]) => stick)).toEqual(
      pressedAgain.map(([destination]) => destination),
    );
    expect(
      new Set(pressedAgain.map(([destination]) => destination?.slot)).size,
    ).toBe(2);
  });

  test("「＝」から棒を取って、同じ所をもう一度押すと、どこを押していても元に戻ること", () => {
    const presses = listCellPoints(3).map((point) => {
      const stick = findPressedStick(scene, point, smallestDigitWidthPx);
      return (
        stick && findLiftedPress(scene, stick, point, smallestDigitWidthPx)
      );
    });

    expect(presses).toEqual(pressedHeights.map(() => ({ kind: "release" })));
  });

  test("「＋」の縦の棒を取って、縦の棒の上の同じ所をもう一度押すと、元に戻ること", () => {
    const stick = operatorPlace(1, "vertical");
    const { x, y } = getPlacePose(createScene(plusEquation), stick);

    const presses = [-0.35, 0, 0.35].map((offset) =>
      findLiftedPress(
        createScene(plusEquation),
        stick,
        { x, y: y + offset },
        smallestDigitWidthPx,
      ),
    );

    expect(presses).toEqual(presses.map(() => ({ kind: "release" })));
  });

  const liftedCases = [
    ["ほかの字の棒", board, eightTop, 1],
    ["「＝」の上の棒", board, operatorPlace(3, "center"), 3],
    ["「＝」の下の棒", board, operatorPlace(3, "parallel"), 3],
    ["「＋」の縦の棒", plusEquation, operatorPlace(1, "vertical"), 1],
  ] as const;

  test.each(liftedCases)(
    "%sを持っているとき、2つの置き場所の真ん中から、上下に 14px ずれて押しても、狙った方を選ぶこと",
    (_, equation, liftedStick, cellIndex) => {
      const aims = listMatchstickDestinations(equation, liftedStick)
        .filter((place) => place.cellIndex === cellIndex)
        .flatMap((place) => {
          const { x, y } = getPlacePose(
            createScene(equation, liftedStick),
            place,
          );
          return [-14, 14].map((wobblePx) => ({
            place,
            point: { x, y: y + wobblePx / smallestDigitWidthPx },
          }));
        });

      const chosen = aims.map(({ point }) =>
        findDropPlace(
          createScene(equation),
          liftedStick,
          point,
          smallestDigitWidthPx,
        ),
      );

      expect(aims).toHaveLength(4);
      expect(chosen).toEqual(aims.map(({ place }) => place));
    },
  );
});

describe("findDropPlace", () => {
  const dropCases = [
    ["置き場所の近くでは、その場所", digitPlace(2, "top")],
    ["持ち上げる前の場所の近くでは、その場所", eightTop],
  ] as const;

  test.each(dropCases)("%sを返すこと", (_, place) => {
    const { x, y } = getPose(place);

    const dropPlace = findDropPlace(
      scene,
      eightTop,
      { x: x + 0.1, y: y - 0.2 },
      pixelsPerUnit,
    );

    expect(dropPlace).toEqual(place);
  });
});
