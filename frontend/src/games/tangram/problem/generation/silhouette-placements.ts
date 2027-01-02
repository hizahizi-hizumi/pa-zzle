import {
  ALL_SECTORS,
  createSectorMask,
  type Direction,
  doSpansOverlap,
  HALF_TURN,
  measureSpans,
  type SectorMask,
  type Spans,
  TOLERANCE,
} from "@/games/tangram/problem/generation/eighth-turns";
import type { Outline } from "@/games/tangram/problem/generation/outline";
import {
  type PackedPoint,
  POINT_RANGE,
  toDecimalPackedPoint,
} from "@/games/tangram/problem/generation/packed-point";
import {
  cornerAnchors,
  pieceShapes,
} from "@/games/tangram/problem/generation/piece-shapes";
import {
  createPlacedPiece,
  getPlacedSpans,
  type PlacedPiece,
} from "@/games/tangram/problem/generation/placed-piece";
import type { DecimalPoint } from "@/games/tangram/puzzle/geometry";

type OutlineSide = Readonly<{
  start: DecimalPoint;
  end: DecimalPoint;
  direction: Direction;
}>;

/** 影からはみ出さない置き方を、見つけた順の番号で持つ。同じ影を何度も読むときに使い回す。 */
export class SilhouettePlacements {
  readonly outline: Outline;
  readonly #sides: readonly OutlineSide[];
  readonly #walls: readonly Spans[];
  readonly #pieces: PlacedPiece[] = [];
  readonly #indexesByShape: Map<PackedPoint, number>[] = pieceShapes.map(
    () => new Map(),
  );
  readonly #indexesAtPoint = new Map<PackedPoint, readonly number[]>();
  readonly #openSectors = new Map<PackedPoint, SectorMask>();
  readonly #decimalPoints = new Map<PackedPoint, DecimalPoint>();
  readonly #orderKeys: number[] = [];

  constructor(outline: Outline) {
    this.outline = outline;
    for (const { point, start, size } of outline) {
      this.#openSectors.set(point, createSectorMask(start, size));
    }
    this.#sides = outline.map(({ point, start }, index) => ({
      start: this.getDecimalPoint(point),
      end: this.getDecimalPoint(outline[(index + 1) % outline.length]!.point),
      direction: start,
    }));
    this.#walls = this.#sides.map(({ start, end }) =>
      measureSpans([start, end]),
    );
  }

  getPiece(index: number): PlacedPiece {
    return this.#pieces[index]!;
  }

  getDecimalPoint(point: PackedPoint): DecimalPoint {
    let decimalPoint = this.#decimalPoints.get(point);
    if (decimalPoint === undefined) {
      decimalPoint = toDecimalPackedPoint(point);
      this.#decimalPoints.set(point, decimalPoint);
    }
    return decimalPoint;
  }

  /** 番号は見つけた順で変わるので、並べるときは形と位置で比べる。 */
  compare(first: number, second: number): number {
    return this.#orderKeys[first]! - this.#orderKeys[second]!;
  }

  doOverlap(first: number, second: number): boolean {
    return doSpansOverlap(
      this.#pieces[first]!.spans,
      this.#pieces[second]!.spans,
    );
  }

  /** 点のまわりの扇のうち、影の中にある所。 */
  getOpenSectors(point: PackedPoint): SectorMask {
    let sectors = this.#openSectors.get(point);
    if (sectors === undefined) {
      sectors = this.#findOpenSectors(this.getDecimalPoint(point));
      this.#openSectors.set(point, sectors);
    }
    return sectors;
  }

  /** ピースの角を点に当てた置き方の番号。 */
  listAt(point: PackedPoint): readonly number[] {
    let indexes = this.#indexesAtPoint.get(point);
    if (indexes === undefined) {
      const open = this.getOpenSectors(point);
      indexes = cornerAnchors.flatMap(({ shape, corner, cover }) => {
        if ((cover & ~open) !== 0) {
          return [];
        }
        const index = this.#findIndex(
          shape,
          point - pieceShapes[shape]!.offsets[corner]!,
        );
        return index < 0 ? [] : [index];
      });
      this.#indexesAtPoint.set(point, indexes);
    }
    return indexes;
  }

  /** はみ出す置き方なら -1。 */
  #findIndex(shape: number, origin: PackedPoint): number {
    const known = this.#indexesByShape[shape]!;
    let index = known.get(origin);
    if (index === undefined) {
      const spans = getPlacedSpans(shape, origin);
      index = -1;
      if (!this.#walls.some((wall) => doSpansOverlap(spans, wall))) {
        index = this.#pieces.length;
        this.#pieces.push(createPlacedPiece(shape, origin));
        this.#orderKeys.push(shape * POINT_RANGE + origin);
      }
      known.set(origin, index);
    }
    return index;
  }

  #findOpenSectors({ x, y }: DecimalPoint): SectorMask {
    let inside = false;
    for (const { start, end, direction } of this.#sides) {
      const onLine =
        Math.abs(
          (end.x - start.x) * (y - start.y) - (end.y - start.y) * (x - start.x),
        ) < TOLERANCE;
      if (
        onLine &&
        Math.min(start.x, end.x) - TOLERANCE < x &&
        x < Math.max(start.x, end.x) + TOLERANCE &&
        Math.min(start.y, end.y) - TOLERANCE < y &&
        y < Math.max(start.y, end.y) + TOLERANCE
      ) {
        return createSectorMask(direction, HALF_TURN);
      }
      if (
        start.y > y !== end.y > y &&
        x < ((end.x - start.x) * (y - start.y)) / (end.y - start.y) + start.x
      ) {
        inside = !inside;
      }
    }
    return inside ? ALL_SECTORS : 0;
  }
}
