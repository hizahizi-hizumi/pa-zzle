import { type ProblemRandom, shuffleProblemValues } from "@/games/problem-seed";
import { countVisibleHeights } from "@/games/skyscrapers/problem/generation/line-arrangements";

/** 全部建った街。高さを行優先で並べる。 */
export type City = readonly number[];

function getCitySize(city: City): number {
  return Math.sqrt(city.length);
}

function pickInteger(limit: number, random: ProblemRandom): number {
  return Math.floor(random() * limit);
}

/** 上の行から、列と重ならない並べ方を後戻りつきで足す。 */
export function createRandomCity(size: number, random: ProblemRandom): City {
  const heights = Array.from({ length: size }, (_, index) => index + 1);
  const rows: number[][] = [];
  function fillRow(row: number[]): boolean {
    const column = row.length;
    if (column === size) {
      return true;
    }
    const open = heights.filter(
      (height) =>
        !row.includes(height) && rows.every((done) => done[column] !== height),
    );
    for (const height of shuffleProblemValues(open, random)) {
      row.push(height);
      if (fillRow(row)) {
        return true;
      }
      row.pop();
    }
    return false;
  }
  for (let order = 0; order < size; order += 1) {
    const row: number[] = [];
    fillRow(row);
    rows.push(row);
  }
  return rows.flat();
}

/** 行ごとに左・右、続けて列ごとに上・下から見えるビルの数。 */
export function listCityClues(city: City): number[] {
  const size = getCitySize(city);
  const orders = Array.from({ length: size }, (_, order) => order);
  const lines = [
    ...orders.map((row) => orders.map((column) => city[row * size + column]!)),
    ...orders.map((column) => orders.map((row) => city[row * size + column]!)),
  ];
  return lines.flatMap((line) => [
    countVisibleHeights(line),
    countVisibleHeights(line.toReversed()),
  ]);
}

type SwappedAxis = "row" | "column" | "height";

const swappedAxes: readonly SwappedAxis[] = ["row", "column", "height"];

/** 行・列・高さの3つのうち2つを決めると残りが決まるので、どの軸も同じ形で読み書きできる。 */
type CityCoordinates = Record<SwappedAxis, number>;

function listCityCoordinates(city: City): CityCoordinates[] {
  const size = getCitySize(city);
  return city.map((height, cell) => ({
    row: Math.floor(cell / size),
    column: cell % size,
    height: height - 1,
  }));
}

function toCity(coordinates: readonly CityCoordinates[]): City {
  const size = Math.sqrt(coordinates.length);
  const city = Array.from({ length: coordinates.length }, () => 0);
  for (const { row, column, height } of coordinates) {
    city[row * size + column] = height + 1;
  }
  return city;
}

/** 2つの行（列・高さ）を、輪になる所だけ入れ替えて、どの行・列にも同じ高さの無い別の街にする。 */
export function switchCityCycle(city: City, random: ProblemRandom): City {
  const size = getCitySize(city);
  const axis = swappedAxes[pickInteger(swappedAxes.length, random)]!;
  const [along, value] = swappedAxes.filter((other) => other !== axis) as [
    SwappedAxis,
    SwappedAxis,
  ];
  const first = pickInteger(size, random);
  const second = (first + 1 + pickInteger(size - 1, random)) % size;
  const start = pickInteger(size, random);
  const coordinates = listCityCoordinates(city);

  function find(axisIndex: number, key: SwappedAxis, index: number) {
    return coordinates.find(
      (cell) => cell[axis] === axisIndex && cell[key] === index,
    )!;
  }

  const cycle: CityCoordinates[] = [];
  let position = start;
  do {
    const from = find(first, along, position);
    const to = find(second, along, position);
    cycle.push(from, to);
    position = find(first, value, to[value])[along];
  } while (position !== start);
  return toCity(
    coordinates.map((cell) =>
      cycle.includes(cell)
        ? { ...cell, [axis]: cell[axis] === first ? second : first }
        : cell,
    ),
  );
}
