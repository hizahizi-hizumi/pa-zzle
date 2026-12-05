import {
  AnalysisGame,
  countBits,
  findShuttleParkingMinimumBays,
} from "@/games/shuttle-parking/problem/generation/state-game";
import type {
  ShuttleParkingCar,
  ShuttleParkingColor,
} from "@/games/shuttle-parking/puzzle/lot";
import type { ShuttleParkingPuzzle } from "@/games/shuttle-parking/puzzle/rules";

const ROWS = 10;
const CARS_PER_ROW = 4;
const CAPACITY = 3;

/**
 * 12×12 の10行に、右へ出る3人乗りの横向きの車を4台ずつ並べた40台の駐車場。同じ行では右の車から出る。
 * 最後の行のいちばん左の車（36番）だけが b で、列は b 3人から始まる。36番を出すには、同じ行の a の3台を先に出して
 * 待たせるので、待機枠は4つ要る。
 */
function createFortyCarPuzzle(bayCount: number): ShuttleParkingPuzzle {
  const cars: ShuttleParkingCar[] = Array.from(
    { length: ROWS * CARS_PER_ROW },
    (_, carId) => ({
      row: Math.floor(carId / CARS_PER_ROW),
      column: (carId % CARS_PER_ROW) * CAPACITY,
      orientation: "horizontal",
      capacity: CAPACITY,
      color: carId === (ROWS - 1) * CARS_PER_ROW ? "b" : "a",
    }),
  );
  const passengers: ShuttleParkingColor[] = [
    ...new Array<ShuttleParkingColor>(CAPACITY).fill("b"),
    ...new Array<ShuttleParkingColor>((cars.length - 1) * CAPACITY).fill("a"),
  ];
  return {
    lot: { size: 12, openSides: ["right"], cars },
    passengers,
    bayCount,
  };
}

describe("AnalysisGame", () => {
  test("32台を超える駐車場でも、最初の局面に全部の車が残ること", () => {
    const game = new AnalysisGame(createFortyCarPuzzle(4));

    expect(countBits(game.start.mask)).toBe(ROWS * CARS_PER_ROW);
  });

  test.each([
    { bayCount: 4, wins: true },
    { bayCount: 3, wins: false },
  ])(
    "33番より後の車の出し方で、待機枠 $bayCount の勝ち負けが決まること",
    ({ bayCount, wins }) => {
      const game = new AnalysisGame(createFortyCarPuzzle(bayCount));

      expect(game.wins(game.start)).toBe(wins);
    },
  );
});

describe("findShuttleParkingMinimumBays", () => {
  test("40台の駐車場で、33番より後の車が決める最小の待機枠を返すこと", () => {
    expect(findShuttleParkingMinimumBays(createFortyCarPuzzle(4))).toBe(4);
  });
});
