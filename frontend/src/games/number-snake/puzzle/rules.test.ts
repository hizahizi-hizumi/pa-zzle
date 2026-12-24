import {
  type NumberSnakeNumbers,
  parseNumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import {
  countNewNumberSnakeConnections,
  isNumberSnakeSolved,
  listNumberSnakeLinks,
  listNumberSnakeSeparatedCells,
} from "@/games/number-snake/puzzle/rules";
import {
  createProblemSeededRandom,
  shuffleProblemValues,
} from "@/games/problem-seed";

const size = 3;

/** 数字を全部のマスから探して、縦・横・斜めの差で隣かを見る総当たり。 */
function inspectPairByScanning(numbers: NumberSnakeNumbers, number: number) {
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      if (numbers[row * size + column] !== number) {
        continue;
      }
      if (!numbers.includes(number + 1)) {
        return "incomplete";
      }
      for (const rowOffset of [-1, 0, 1]) {
        for (const columnOffset of [-1, 0, 1]) {
          const nextRow = row + rowOffset;
          const nextColumn = column + columnOffset;
          const inside =
            nextRow >= 0 &&
            nextRow < size &&
            nextColumn >= 0 &&
            nextColumn < size;
          if (inside && numbers[nextRow * size + nextColumn] === number + 1) {
            return "connected";
          }
        }
      }
      return "separated";
    }
  }
  return "incomplete";
}

function createRandomNumbers(seed: string): NumberSnakeNumbers {
  const random = createProblemSeededRandom(seed);
  const placedRatio = random();
  const shuffled = shuffleProblemValues(
    Array.from({ length: size * size }, (_, index) => index + 1),
    random,
  );
  return shuffled.map((number) => (random() < placedRatio ? number : null));
}

const solvedNumbers = parseNumberSnakeNumbers(["1 3 4", "8 2 5", "9 7 6"]);

describe("listNumberSnakeLinks", () => {
  const randomNumbers = Array.from({ length: 60 }, (_, index) =>
    createRandomNumbers(`number-snake-links-${index}`),
  );

  test("途中のどの盤面でも、続く数字の組の状態が総当たりと一致すること", () => {
    const states = randomNumbers.map((numbers) =>
      listNumberSnakeLinks(size, numbers).map(({ state }) => state),
    );

    expect(states).toEqual(
      randomNumbers.map((numbers) =>
        Array.from({ length: size * size - 1 }, (_, index) =>
          inspectPairByScanning(numbers, index + 1),
        ),
      ),
    );
  });

  test("そろった組は、その数字のマスから次の数字のマスへの向きで返すこと", () => {
    const [first] = listNumberSnakeLinks(
      size,
      parseNumberSnakeNumbers([". 2 .", "1 . .", ". . ."]),
    );

    expect(first).toEqual({
      number: 1,
      state: "connected",
      cellIndices: [3, 1],
    });
  });
});

describe("listNumberSnakeSeparatedCells", () => {
  test("離れた組の両方のマスだけを返すこと", () => {
    const cells = listNumberSnakeSeparatedCells(
      listNumberSnakeLinks(
        size,
        parseNumberSnakeNumbers(["1 2 .", ". . .", "3 . 9"]),
      ),
    );

    expect([...cells].sort()).toEqual([1, 6]);
  });
});

describe("isNumberSnakeSolved", () => {
  const cases = [
    ["全部つながった", solvedNumbers, true],
    [
      "1マス空いた",
      solvedNumbers.map((number) => (number === 5 ? null : number)),
      false,
    ],
    [
      "全部埋まって1か所離れた",
      parseNumberSnakeNumbers(["1 2 3", "4 5 6", "7 8 9"]),
      false,
    ],
  ] as const;

  test.each(cases)("%s盤面を判定すること", (_, numbers, expected) => {
    const solved = isNumberSnakeSolved(size, numbers);

    expect(solved).toBe(expected);
  });
});

describe("countNewNumberSnakeConnections", () => {
  const before = parseNumberSnakeNumbers(["1 . 4", ". 2 .", "9 . ."]);
  const cases = [
    ["前後の両方とつながる数字を置いた", ["1 3 4", ". 2 .", "9 . ."], 2],
    ["前とだけつながる数字を置いた", ["1 . 4", ". 2 .", "9 3 ."], 1],
    ["どれともつながらない数字を置いた", ["1 . 4", ". 2 6", "9 . ."], 0],
    ["数字を外した", ["1 . 4", ". . .", "9 . ."], 0],
  ] as const;

  test.each(cases)(
    "%sなら、増えたつながりの数を返すこと",
    (_, rows, expected) => {
      const count = countNewNumberSnakeConnections(
        size,
        before,
        parseNumberSnakeNumbers(rows),
      );

      expect(count).toBe(expected);
    },
  );
});
