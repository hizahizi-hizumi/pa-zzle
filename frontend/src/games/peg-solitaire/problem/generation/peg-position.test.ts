import {
  isPegPositionSplit,
  listNextPositions,
  listPegHoles,
  listPreviousPositions,
  readPegPosition,
  toPegSolitairePegs,
} from "@/games/peg-solitaire/problem/generation/peg-position";
import { decodePegSolitairePegs } from "@/games/peg-solitaire/problem/problem-pool";
import { pegSolitaireCrossBoard } from "@/games/peg-solitaire/puzzle/cross-board";
import { listPegSolitaireJumps } from "@/games/peg-solitaire/puzzle/rules";
import { applyPegSolitaireJump } from "@/games/peg-solitaire/puzzle/transitions";
import { createProblemSeededRandom } from "@/games/problem-seed";

const random = createProblemSeededRandom("peg-solitaire-position");
const randomPegs = Array.from({ length: 200 }, () => {
  const density = random();
  return pegSolitaireCrossBoard.holes.map(() => random() < density);
});

function sortNumbers(values: readonly number[]): number[] {
  return values.toSorted((left, right) => left - right);
}

describe("readPegPosition", () => {
  test("33穴のどの並びも、数にして元の並びへ戻せること", () => {
    const restored = randomPegs.map((pegs) =>
      toPegSolitairePegs(readPegPosition(pegs)),
    );

    expect(restored).toEqual(randomPegs);
  });
});

describe("listPegHoles", () => {
  test("最後の穴も含めて、ペグのある穴を小さい順に並べること", () => {
    const holes = listPegHoles(2 ** 32 + 2 ** 31 + 1);

    expect(holes).toEqual([0, 31, 32]);
  });
});

describe("listNextPositions", () => {
  test("遊ぶときのルールで跳べる手の、跳んだ後の並びと一致すること", () => {
    const next = randomPegs.map((pegs) =>
      sortNumbers(listNextPositions(readPegPosition(pegs))),
    );

    expect(next).toEqual(
      randomPegs.map((pegs) =>
        sortNumbers(
          listPegSolitaireJumps(pegSolitaireCrossBoard, pegs).map((jump) =>
            readPegPosition(applyPegSolitaireJump(pegs, jump)),
          ),
        ),
      ),
    );
  });
});

describe("listPreviousPositions", () => {
  test("どの並びも、1回跳ぶと元の並びになること", () => {
    const positions = randomPegs.map(readPegPosition);

    const returned = positions.filter((position) =>
      listPreviousPositions(position).every((previous) =>
        listNextPositions(previous).includes(position),
      ),
    );

    expect(returned).toEqual(positions);
  });
});

describe("isPegPositionSplit", () => {
  const cases = [
    {
      name: "跳んで近づけるまとまりどうしは、届き合う",
      encodedPegs: ".../.../##.#.../......./......./.../...",
      expected: false,
    },
    {
      name: "跳べる手が残っていても、遠いまとまりどうしは、届き合わない",
      encodedPegs: "##./.../......./......./......./.../.##",
      expected: true,
    },
    {
      name: "1つのペグは、届き合わないとしない",
      encodedPegs: ".../.../......./...#.../......./.../...",
      expected: false,
    },
  ];

  test.each(cases)("$nameと答えること", ({ encodedPegs, expected }) => {
    const split = isPegPositionSplit(
      readPegPosition(decodePegSolitairePegs(encodedPegs)),
    );

    expect(split).toBe(expected);
  });
});
