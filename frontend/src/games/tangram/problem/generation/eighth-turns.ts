import type { DecimalPoint } from "@/games/tangram/puzzle/geometry";

/**
 * 45度刻みの8つの向き。0 が右で、時計回りに増える。点のまわりの8つの扇は、始まりの向きの番号で呼び、扇の集まりは
 * 番号のビットで表す。
 */
export type Direction = number;
export type SectorMask = number;

export const FULL_TURN = 8;
export const HALF_TURN = 4;
export const ALL_SECTORS: SectorMask = 255;
/** 小数で比べるときの許容誤差。1 は小さい三角形の短い辺の 1/√2。 */
export const TOLERANCE = 1e-6;

export const directionVectors: readonly DecimalPoint[] = Array.from(
  { length: FULL_TURN },
  (_, direction) => ({
    x: Math.cos((direction * Math.PI) / 4),
    y: Math.sin((direction * Math.PI) / 4),
  }),
);

export function wrapDirection(direction: number): Direction {
  return direction & (FULL_TURN - 1);
}

export function findDirection(
  start: DecimalPoint,
  end: DecimalPoint,
): Direction {
  return wrapDirection(
    Math.round(Math.atan2(end.y - start.y, end.x - start.x) / (Math.PI / 4)),
  );
}

export function createSectorMask(start: Direction, size: number): SectorMask {
  let mask = 0;
  for (let offset = 0; offset < size; offset += 1) {
    mask |= 1 << wrapDirection(start + offset);
  }
  return mask;
}

export function hasSector(mask: SectorMask, sector: number): boolean {
  return (mask & (1 << wrapDirection(sector))) !== 0;
}

export type SectorRun = Readonly<{ start: Direction; size: number }>;

const runsByMask: readonly (readonly SectorRun[])[] = Array.from(
  { length: ALL_SECTORS + 1 },
  (_, mask) => {
    if (mask === ALL_SECTORS) {
      return [{ start: 0, size: FULL_TURN }];
    }
    const runs: SectorRun[] = [];
    for (let start = 0; start < FULL_TURN; start += 1) {
      if (hasSector(mask, start) && !hasSector(mask, start - 1)) {
        let size = 1;
        while (hasSector(mask, start + size)) {
          size += 1;
        }
        runs.push({ start, size });
      }
    }
    return runs;
  },
);

/** 隣り合ってつながった扇の並び。 */
export function listSectorRuns(mask: SectorMask): readonly SectorRun[] {
  return runsByMask[mask]!;
}

/** 横・縦と2つの斜めの向きに測った端から端まで。最小と最大を交互に並べる。 */
export type Spans = readonly number[];

export function measureSpans(points: readonly DecimalPoint[]): Spans {
  const measured = [
    points.map(({ x }) => x),
    points.map(({ y }) => y),
    points.map(({ x, y }) => x + y),
    points.map(({ x, y }) => x - y),
  ];
  return measured.flatMap((values) => [
    Math.min(...values),
    Math.max(...values),
  ]);
}

export function moveSpans(spans: Spans, { x, y }: DecimalPoint): Spans {
  return [
    spans[0]! + x,
    spans[1]! + x,
    spans[2]! + y,
    spans[3]! + y,
    spans[4]! + x + y,
    spans[5]! + x + y,
    spans[6]! + x - y,
    spans[7]! + x - y,
  ];
}

/** 辺がどれも45度の倍数を向く、へこみの無い形どうしなら、4つの向きのどれかで離れているかだけで決まる。 */
export function doSpansOverlap(first: Spans, second: Spans): boolean {
  return (
    first[1]! > second[0]! + TOLERANCE &&
    second[1]! > first[0]! + TOLERANCE &&
    first[3]! > second[2]! + TOLERANCE &&
    second[3]! > first[2]! + TOLERANCE &&
    first[5]! > second[4]! + TOLERANCE &&
    second[5]! > first[4]! + TOLERANCE &&
    first[7]! > second[6]! + TOLERANCE &&
    second[7]! > first[6]! + TOLERANCE
  );
}
