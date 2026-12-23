import { createSkyscrapersExampleSession } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/example-city";
import {
  pressSkyscrapersExample,
  type SkyscrapersExampleGroup,
  type SkyscrapersExamplePress,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/example-group";
import {
  findSkyscrapersExampleHint,
  followSkyscrapersExampleHint,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/example-hint";

const secondLot: SkyscrapersExamplePress = {
  kind: "lot",
  city: 0,
  cellIndex: 1,
};
const thirdLot: SkyscrapersExamplePress = {
  kind: "lot",
  city: 0,
  cellIndex: 2,
};
const clue: SkyscrapersExamplePress = { kind: "clue", city: 0 };

function height(pressed: number): SkyscrapersExamplePress {
  return { kind: "height", height: pressed };
}

const hints = [secondLot, height(1)];
const initial: SkyscrapersExampleGroup = {
  sessions: [
    createSkyscrapersExampleSession({
      heights: [3, null, 4, 2],
      leftClue: 2,
    }),
  ],
  inputMode: "building",
};

function findHintAfter(
  presses: readonly SkyscrapersExamplePress[],
): SkyscrapersExamplePress | null {
  let group = initial;
  let progress = { step: 0, cities: initial };
  for (const press of presses) {
    const { group: next } = pressSkyscrapersExample(group, press, 0);
    progress = followSkyscrapersExampleHint(
      hints,
      progress,
      press,
      group,
      next,
      initial,
    );
    group = next;
  }
  return findSkyscrapersExampleHint(hints, progress, group);
}

describe("findSkyscrapersExampleHint", () => {
  const cases = [
    ["まだ押していない", [], secondLot],
    ["手がかりのマスを選んだ", [secondLot], height(1)],
    ["手がかりを終えた", [secondLot, height(1)], null],
    ["高さを押す前に別のマスを選んだ", [secondLot, thirdLot], secondLot],
    [
      "別のマスから手がかりのマスへ戻った",
      [secondLot, thirdLot, secondLot],
      height(1),
    ],
    ["手がかりと違う高さを建てた", [secondLot, height(3)], null],
    [
      "違う高さを消して元の街に戻した",
      [secondLot, height(3), height(3)],
      height(1),
    ],
    [
      "ほかのマスのビルを消して建て直した",
      [thirdLot, height(4), height(4)],
      secondLot,
    ],
    ["外の数字を押した", [clue], secondLot],
  ] as const satisfies readonly (readonly [
    string,
    readonly SkyscrapersExamplePress[],
    SkyscrapersExamplePress | null,
  ])[];

  test.each(cases)(
    "%s ときの、次に押す所を返すこと",
    (_, presses, expected) => {
      const hint = findHintAfter(presses);

      expect(hint).toEqual(expected);
    },
  );
});
