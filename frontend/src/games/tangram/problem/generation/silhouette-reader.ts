import {
  type Direction,
  directionVectors,
  HALF_TURN,
  hasSector,
  listSectorRuns,
  type SectorMask,
  type SectorRun,
  TOLERANCE,
  wrapDirection,
} from "@/games/tangram/problem/generation/eighth-turns";
import type { PackedPoint } from "@/games/tangram/problem/generation/packed-point";
import {
  areasByKind,
  measureSideLength,
  type PieceShape,
  pieceCountsByKind,
  pieceShapes,
  type SideLength,
} from "@/games/tangram/problem/generation/piece-shapes";
import { getCoveredSectors } from "@/games/tangram/problem/generation/placed-piece";
import type { SilhouettePlacements } from "@/games/tangram/problem/generation/silhouette-placements";

/**
 * 影を読む人の見方。
 * - `comparesSideLengths`: 両端が出っ張った辺の長さを見て、ピースの辺を並べて作れない置き方を、置く前に外すか。
 * - `reservesLastPieces`: 1枚しか残っていない種類のピースしか入らない所があると気づき、そのピースのほかの置き方を外すか。
 * - `followLimit`: 1通りに決まるピースを、頭の中で続けて何枚まで追うか。
 */
export type TangramReaderTraits = Readonly<{
  comparesSideLengths: boolean;
  reservesLastPieces: boolean;
  followLimit: number;
}>;

/** 枝を比べるとき、1か所でいくつの置き方まで見比べるか。 */
const BRANCH_LIMIT = 3;
/** 1つの影で調べる局面の上限。 */
const POSITION_LIMIT = 60_000;
/** 手当たりしだいに試す人の誤りを数えるときに調べる局面の上限。 */
const MISTAKE_POSITION_LIMIT = 20_000;

/** 調べる局面が上限を超えた。 */
export class TangramSearchLimitError extends Error {}

/** 決まるピースを続けて置いても、上限までに行き詰まらない。 */
const NEVER_STUCK = 99;
/** どの枝を比べても、上限までに全部は行き詰まらない。 */
const NEVER_REFUTED = 999;

/** 入る置き方の並び。出っ張った角の扇か、残り1枚のピース。 */
type Spot = readonly number[];

/** 角に当てた置き方。`index` は、当てたピースの角。 */
type CornerFit = Readonly<{
  placement: number;
  shape: PieceShape;
  index: number;
}>;

/** 空いている所が出っ張った角になる点。 */
type OpenCorner = { runs: readonly SectorRun[]; fits: CornerFit[] };

/** 影の残りの所。 */
class Position {
  readonly placed: readonly number[];
  readonly remaining: readonly number[];
  /** まだ空きのある点ごとの、空いている扇。 */
  readonly open: ReadonlyMap<PackedPoint, SectorMask>;
  /** 空きのある点に角を当てる置き方。 */
  candidates: number[];
  cornerSpots: readonly Spot[] = [];
  /** 入るものの無い角がある。 */
  isStuck = false;
  spots: readonly Spot[] | null = null;
  isCompletable: boolean | null = null;
  followCount = NEVER_STUCK;
  followedLimit = 0;
  readonly branchWeights = new Map<number, number>();
  readonly nextPositions = new Map<number, Position>();

  constructor(
    placed: readonly number[],
    remaining: readonly number[],
    open: ReadonlyMap<PackedPoint, SectorMask>,
    candidates: number[],
  ) {
    this.placed = placed;
    this.remaining = remaining;
    this.open = open;
    this.candidates = candidates;
  }

  get isFilled(): boolean {
    return this.remaining.every((count) => count === 0);
  }
}

/** 1か所を絞った読み。 */
type SpotReading = {
  placement: number;
  /** 外すまでに頭の中で置いたピースの数。 */
  weight: number;
  refutedCount: number;
  candidateCount: number;
};

/** 読みの段。0 は見て決まる、1 は置くとすぐ行き詰まる、2・3 は決まるピースを1枚・続けて何枚か追う、4 は枝を比べる。 */
type ReadingStage = 0 | 1 | 2 | 3 | 4;
const readingStages = [0, 1, 2, 3, 4] as const satisfies ReadingStage[];

/** 影を読み進めた道筋の要約。1か所も決められなければ、段は `null`。 */
export type TangramReading = Readonly<{
  /** 読みで決められずに残ったピースの数。 */
  unreadPieceCount: number;
  deepestStage: ReadingStage | null;
  heaviestSpotWeight: number;
  totalWeight: number;
  firstStage: ReadingStage | null;
}>;

function sumBy<T>(values: readonly T[], measure: (value: T) => number): number {
  return values.reduce((sum, value) => sum + measure(value), 0);
}

/** 長さ `side` の辺から `part` を取った残りを、ピースの辺の和で作れるか。 */
function canFillSide(side: SideLength, part: SideLength): boolean {
  return side.units >= part.units && side.roots >= part.roots;
}

/**
 * 手当たりしだいに試す順。`tightest-corner` は、入る置き方がいちばん少ない角を埋める。`largest-piece` は、残りのうち
 * いちばん大きいピースを角の合う所へ置き、合う所が無ければ角から埋める。
 */
export type TrialOrder = "tightest-corner" | "largest-piece";

const kindsByArea = areasByKind
  .map((area, kind) => ({ area, kind }))
  .toSorted((first, second) => second.area - first.area)
  .map(({ kind }) => kind);

/** 局面ごとの、行き詰まりだと分かるまでに置く数。 */
type MistakeCounts = Map<Position, number>;

/**
 * 1つの影を、決まった見方で読む。調べた局面は使い回す。
 *
 * 読む人について、次の2つを仮定する。
 * - ピースは、今ある角に角を合わせて置くものとして数える。
 * - 1か所を絞るために外した置き方を、ほかの所を見るときまで覚えておかない。外した置き方に印を付ける操作が無く、
 *   1枚決めるまでに外す置き方が20通りを超える影もあるため。
 */
export class SilhouetteReader {
  readonly #placements: SilhouettePlacements;
  readonly #traits: TangramReaderTraits;
  readonly #positions = new Map<string, Position>();
  readonly #start: Position;

  constructor(placements: SilhouettePlacements, traits: TangramReaderTraits) {
    this.#placements = placements;
    this.#traits = traits;
    const open = new Map(
      placements.outline.map(({ point }) => [
        point,
        placements.getOpenSectors(point),
      ]),
    );
    this.#start = this.#settle(
      new Position(
        [],
        pieceCountsByKind,
        open,
        [...open.keys()].flatMap((point) => placements.listAt(point)),
      ),
    );
    this.#positions.set("", this.#start);
  }

  /** 始めの影の角に、ピースの角を当てる置き方。 */
  get startCandidates(): readonly number[] {
    return this.#start.candidates;
  }

  /** 全部の埋め方。どれも置き方の番号の並び。 */
  listSolutions(): (readonly number[])[] {
    return this.#listCompletions(this.#start);
  }

  #listCompletions(position: Position): (readonly number[])[] {
    if (position.isFilled) {
      return [position.placed];
    }
    return position.isStuck
      ? []
      : position.cornerSpots[0]!.flatMap((candidate) =>
          this.#listCompletions(this.#place(position, candidate)),
        );
  }

  #place(position: Position, index: number): Position {
    let next = position.nextPositions.get(index);
    if (next === undefined) {
      next = this.#createNextPosition(position, index);
      position.nextPositions.set(index, next);
    }
    return next;
  }

  /** これまでに調べた局面の数。 */
  get positionCount(): number {
    return this.#positions.size;
  }

  /** 同じ置き方の集まりになる局面は、置いた順が違っても1つにまとめる。 */
  #createNextPosition(position: Position, index: number): Position {
    const placed = [...position.placed, index].sort(
      (first, second) => first - second,
    );
    const key = placed.join();
    const known = this.#positions.get(key);
    if (known !== undefined) {
      return known;
    }
    if (this.#positions.size > POSITION_LIMIT) {
      throw new TangramSearchLimitError();
    }
    const placements = this.#placements;
    const piece = placements.getPiece(index);
    const remaining = position.remaining.with(
      piece.kind,
      position.remaining[piece.kind]! - 1,
    );
    const open = new Map<PackedPoint, SectorMask>();
    for (const [point, sectors] of position.open) {
      const left =
        sectors &
        ~getCoveredSectors(piece, point, placements.getDecimalPoint(point));
      if (left !== 0) {
        open.set(point, left);
      }
    }
    const candidates = position.candidates.filter(
      (candidate) =>
        remaining[placements.getPiece(candidate).kind]! > 0 &&
        !placements.doOverlap(candidate, index),
    );
    const newPoints = piece.points.filter((point) => !position.open.has(point));
    for (const point of newPoints) {
      const left = placed.reduce(
        (sectors, other) =>
          sectors &
          ~getCoveredSectors(
            placements.getPiece(other),
            point,
            placements.getDecimalPoint(point),
          ),
        placements.getOpenSectors(point),
      );
      if (left === 0) {
        continue;
      }
      open.set(point, left);
      for (const candidate of placements.listAt(point)) {
        if (
          remaining[placements.getPiece(candidate).kind]! > 0 &&
          !placed.some((other) => placements.doOverlap(candidate, other))
        ) {
          candidates.push(candidate);
        }
      }
    }
    const next = this.#settle(
      new Position(placed, remaining, open, candidates),
    );
    this.#positions.set(key, next);
    return next;
  }

  /** 見る所と、そこに入る置き方を並べる。見方が外す置き方は、ここで除く。 */
  #settle(position: Position): Position {
    const placements = this.#placements;
    // 2つの角を今ある点に当てる置き方は、2回入っている。
    position.candidates = position.candidates
      .sort((first, second) => placements.compare(first, second))
      .filter(
        (candidate, index, sorted) =>
          index === 0 || sorted[index - 1] !== candidate,
      );
    if (position.isFilled) {
      return position;
    }
    const corners = new Map<PackedPoint, OpenCorner>();
    for (const [point, sectors] of position.open) {
      const runs = listSectorRuns(sectors).filter(
        ({ size }) => size < HALF_TURN,
      );
      if (runs.length > 0) {
        corners.set(point, { runs, fits: [] });
      }
    }
    for (const placement of position.candidates) {
      const { points, shape } = placements.getPiece(placement);
      for (let index = 0; index < points.length; index += 1) {
        corners
          .get(points[index]!)
          ?.fits.push({ placement, shape: pieceShapes[shape]!, index });
      }
    }
    if (this.#traits.comparesSideLengths) {
      const unfit = new Set<number>();
      for (const [point, { runs, fits }] of corners) {
        for (const { start, size } of runs) {
          this.#addUnfitPlacements(unfit, position, point, fits, start, true);
          this.#addUnfitPlacements(
            unfit,
            position,
            point,
            fits,
            wrapDirection(start + size),
            false,
          );
        }
      }
      if (unfit.size > 0) {
        position.candidates = position.candidates.filter(
          (candidate) => !unfit.has(candidate),
        );
        for (const corner of corners.values()) {
          corner.fits = corner.fits.filter(
            ({ placement }) => !unfit.has(placement),
          );
        }
      }
    }

    const spots: Spot[] = [];
    for (const { runs, fits } of corners.values()) {
      for (const { start, size } of runs) {
        for (let offset = 0; offset < size; offset += 1) {
          const spot: number[] = [];
          for (const { placement, shape, index } of fits) {
            if (hasSector(shape.corners[index]!.cover, start + offset)) {
              spot.push(placement);
            }
          }
          spots.push(spot);
        }
      }
    }
    position.cornerSpots = this.#sortSpots(spots);
    position.isStuck = (position.cornerSpots[0]?.length ?? 0) === 0;
    if (this.#traits.reservesLastPieces && !position.isStuck) {
      const kept = this.#dropReserved(position, position.cornerSpots);
      if (kept.length < position.candidates.length) {
        position.candidates = kept;
        return this.#settle(position);
      }
    }
    return position;
  }

  /** 角 `point` から向き `direction` へ伸びる辺の長さが、ピースの辺の和にならなくなる置き方を `unfit` に足す。 */
  #addUnfitPlacements(
    unfit: Set<number>,
    position: Position,
    point: PackedPoint,
    fits: readonly CornerFit[],
    direction: Direction,
    isLeadingSide: boolean,
  ): void {
    const along = fits.filter(({ shape, index }) => {
      const { start, size } = shape.corners[index]!;
      return (
        direction === (isLeadingSide ? start : wrapDirection(start + size))
      );
    });
    const far =
      along.length === 0
        ? null
        : this.#findFarEnd(position, point, direction, isLeadingSide);
    if (far === null) {
      return;
    }
    const side = measureSideLength(far - point, direction);
    for (const { placement, shape, index } of along) {
      const part = shape.sideLengths.at(isLeadingSide ? index : index - 1)!;
      if (side === null || !canFillSide(side, part)) {
        unfit.add(placement);
      }
    }
  }

  /** 辺の先の端。まっすぐ続く点は飛ばす。先の端がへこんでいるか、途切れていれば `null`。 */
  #findFarEnd(
    position: Position,
    point: PackedPoint,
    direction: Direction,
    isLeadingSide: boolean,
  ): PackedPoint | null {
    const from = this.#placements.getDecimalPoint(point);
    const vector = directionVectors[direction]!;
    const ahead: { point: PackedPoint; distance: number }[] = [];
    for (const other of position.open.keys()) {
      const { x, y } = this.#placements.getDecimalPoint(other);
      const [dx, dy] = [x - from.x, y - from.y];
      const distance = dx * vector.x + dy * vector.y;
      if (
        Math.abs(dx * vector.y - dy * vector.x) < TOLERANCE &&
        distance > TOLERANCE
      ) {
        ahead.push({ point: other, distance });
      }
    }
    ahead.sort((first, second) => first.distance - second.distance);
    for (const { point: other } of ahead) {
      const sectors = position.open.get(other)!;
      let size = 0;
      while (
        size < 8 &&
        hasSector(
          sectors,
          isLeadingSide
            ? direction + HALF_TURN - 1 - size
            : direction + HALF_TURN + size,
        )
      ) {
        size += 1;
      }
      if (size !== HALF_TURN) {
        return size < HALF_TURN ? other : null;
      }
    }
    return null;
  }

  /** 入る置き方の少ない順に並べ、同じ所は1つにまとめる。同じ数なら形と位置の順にし、見つけた順に依らないようにする。 */
  #sortSpots(spots: readonly Spot[]): Spot[] {
    return spots
      .toSorted((first, second) => this.#compareSpots(first, second))
      .filter(
        (spot, index, sorted) =>
          index === 0 || this.#compareSpots(sorted[index - 1]!, spot) !== 0,
      );
  }

  #compareSpots(first: Spot, second: Spot): number {
    if (first.length !== second.length) {
      return first.length - second.length;
    }
    for (let index = 0; index < first.length; index += 1) {
      if (first[index] !== second[index]) {
        return this.#placements.compare(first[index]!, second[index]!);
      }
    }
    return 0;
  }

  /** 1枚しか残っていない種類のピースしか入らない所があれば、そのピースのほかの置き方を除く。 */
  #dropReserved(position: Position, spots: readonly Spot[]): number[] {
    const placements = this.#placements;
    const dropped = new Set<number>();
    for (const spot of spots) {
      const kind =
        spot.length === 0 ? null : placements.getPiece(spot[0]!).kind;
      if (
        kind === null ||
        position.remaining[kind] !== 1 ||
        spot.some((candidate) => placements.getPiece(candidate).kind !== kind)
      ) {
        continue;
      }
      for (const candidate of position.candidates) {
        if (
          placements.getPiece(candidate).kind === kind &&
          !spot.includes(candidate)
        ) {
          dropped.add(candidate);
        }
      }
    }
    return position.candidates.filter((candidate) => !dropped.has(candidate));
  }

  #isCompletable(position: Position): boolean {
    position.isCompletable ??=
      position.isFilled ||
      (!position.isStuck &&
        position.cornerSpots[0]!.some((candidate) =>
          this.#isCompletable(this.#place(position, candidate)),
        ));
    return position.isCompletable;
  }

  #leadsToCompletion(position: Position, candidate: number): boolean {
    return this.#isCompletable(this.#place(position, candidate));
  }

  #listPlacementsOfKind(position: Position, kind: number): Spot {
    return position.candidates.filter(
      (candidate) => this.#placements.getPiece(candidate).kind === kind,
    );
  }

  /**
   * 先を追うときに見る所。出っ張った角と、残り1枚の種類のピース。
   * ピースの置ける所は、今ある角に角を合わせる所だけを数える。後からできる角にしか合わないピースもあるので、最後まで埋まる
   * 局面なのに埋まる置き方が1つも入っていない並びは使わない。使うと、読みが誤った置き方だけに絞れてしまう。
   */
  #listSpots(position: Position): readonly Spot[] {
    if (position.spots === null) {
      const spots = [...position.cornerSpots];
      const isCompletable = this.#isCompletable(position);
      position.remaining.forEach((count, kind) => {
        if (count === 1) {
          const spot = this.#listPlacementsOfKind(position, kind);
          if (
            !isCompletable ||
            spot.some((candidate) =>
              this.#leadsToCompletion(position, candidate),
            )
          ) {
            spots.push(spot);
          }
        }
      });
      position.spots = this.#sortSpots(spots);
    }
    return position.spots;
  }

  /** 今の盤面で見る所。大きい三角形から決める解き方もあるので、2枚残っている種類のピースも足す。 */
  #listVisibleSpots(position: Position): readonly Spot[] {
    const pairs = position.remaining.flatMap((count, kind) => {
      const spot =
        count === 2 ? this.#listPlacementsOfKind(position, kind) : [];
      return spot.some((candidate) =>
        this.#leadsToCompletion(position, candidate),
      )
        ? [spot]
        : [];
    });
    return [...this.#listSpots(position), ...pairs];
  }

  #isDead(position: Position): boolean {
    return (
      position.isStuck ||
      (!position.isFilled && this.#listSpots(position)[0]!.length === 0)
    );
  }

  #listSettledPlacements(position: Position): Set<number> {
    return new Set(
      this.#listSpots(position)
        .filter((spot) => spot.length === 1)
        .map(([candidate]) => candidate!),
    );
  }

  /** 1通りに決まるピースを続けて置き、行き詰まるまでの枚数。`limit` までに行き詰まらなければ `NEVER_STUCK`。 */
  #countFollowedPlacements(position: Position, limit: number): number {
    if (this.#isDead(position)) {
      return 0;
    }
    if (limit <= 0 || position.isFilled) {
      return NEVER_STUCK;
    }
    if (
      position.followedLimit < limit &&
      position.followCount === NEVER_STUCK
    ) {
      let fewest = NEVER_STUCK;
      for (const candidate of this.#listSettledPlacements(position)) {
        fewest = Math.min(
          fewest,
          1 +
            this.#countFollowedPlacements(
              this.#place(position, candidate),
              Math.min(limit, fewest - 1) - 1,
            ),
        );
      }
      position.followCount = Math.min(fewest, NEVER_STUCK);
      position.followedLimit = limit;
    }
    return position.followCount <= limit ? position.followCount : NEVER_STUCK;
  }

  /** 2〜3通り残る所のどれを置いても行き詰まると分かるまでに、頭の中で置く枚数。分からなければ `NEVER_REFUTED`。 */
  #weighBranches(position: Position, limit: number): number {
    if (limit <= 0 || position.isFilled) {
      return NEVER_REFUTED;
    }
    const known = position.branchWeights.get(limit);
    if (known !== undefined) {
      return known;
    }
    let lightest = NEVER_REFUTED;
    for (const spot of this.#listSpots(position)) {
      if (spot.length < 2 || spot.length > BRANCH_LIMIT) {
        continue;
      }
      let weight = 0;
      for (const candidate of spot) {
        const followed = this.#countFollowedPlacements(
          this.#place(position, candidate),
          limit - 1,
        );
        weight += 1 + (followed === NEVER_STUCK ? NEVER_REFUTED : followed);
        if (weight >= lightest) {
          break;
        }
      }
      lightest = Math.min(lightest, weight);
    }
    for (const candidate of this.#listSettledPlacements(position)) {
      lightest = Math.min(
        lightest,
        1 + this.#weighBranches(this.#place(position, candidate), limit - 1),
      );
    }
    position.branchWeights.set(limit, lightest);
    return lightest;
  }

  /** 誤った置き方を、段 `stage` までの読みで外すまでに、続けて頭の中で置く枚数。外せなければ `null`。 */
  #refute(
    position: Position,
    candidate: number,
    stage: ReadingStage,
  ): number | null {
    if (stage < 1) {
      return null;
    }
    const next = this.#place(position, candidate);
    if (this.#isDead(next)) {
      return 0;
    }
    if (stage < 2) {
      return null;
    }
    const { followLimit } = this.#traits;
    const followed = this.#countFollowedPlacements(
      next,
      stage === 2 ? 1 : followLimit,
    );
    if (followed !== NEVER_STUCK) {
      return followed;
    }
    if (stage < 4) {
      return null;
    }
    const weight = this.#weighBranches(next, followLimit);
    return weight >= NEVER_REFUTED ? null : weight;
  }

  /** 見る所のうち、段 `stage` までの読みで、最後まで埋まる置き方だけに絞れるもの。 */
  #readSpots(position: Position, stage: ReadingStage): SpotReading[] {
    const unreserved = new Set(
      this.#dropReserved(position, this.#listSpots(position)),
    );
    const readings = new Map<number, SpotReading>();
    for (const spot of this.#listVisibleSpots(position)) {
      const good = new Set(this.#filterCompletable(position, spot));
      const [placement] = good;
      if (placement === undefined) {
        continue;
      }
      const wrong = spot.filter((candidate) => !good.has(candidate));
      const followedCounts: number[] = [];
      for (const candidate of wrong) {
        const followed = this.#refute(position, candidate, stage);
        if (followed === null) {
          break;
        }
        followedCounts.push(followed);
      }
      if (followedCounts.length < wrong.length) {
        continue;
      }
      const weighed = followedCounts.filter((_, index) =>
        unreserved.has(wrong[index]!),
      );
      const reading = {
        placement,
        weight: sumBy(weighed, (followed) => 1 + followed),
        refutedCount: weighed.length,
        candidateCount: spot.length,
      };
      const known = readings.get(placement);
      if (known === undefined || this.#compareReadings(reading, known) < 0) {
        readings.set(placement, reading);
      }
    }
    return [...readings.values()].sort((first, second) =>
      this.#compareReadings(first, second),
    );
  }

  #compareReadings(first: SpotReading, second: SpotReading): number {
    return (
      first.weight - second.weight ||
      first.refutedCount - second.refutedCount ||
      first.candidateCount - second.candidateCount ||
      this.#placements.compare(first.placement, second.placement)
    );
  }

  /**
   * いちばん浅い段で決まる所から、決まるだけ置き続ける。埋め方が2通り以上ある影では、残った置き方がどれも最後まで埋まるなら、
   * そこは決まったとみなす。同じ局面で決まる所がいくつもあれば全部に置き、重さはいちばん軽い1か所の分だけを足す。
   */
  read(): TangramReading {
    let position = this.#start;
    const steps: { stage: ReadingStage; weight: number }[] = [];
    while (!position.isFilled) {
      let step: { stage: ReadingStage; readings: SpotReading[] } | null = null;
      for (const stage of readingStages) {
        const readings = this.#readSpots(position, stage);
        if (readings.length > 0) {
          step = { stage, readings };
          break;
        }
      }
      if (step === null) {
        break;
      }
      steps.push({ stage: step.stage, weight: step.readings[0]!.weight });
      for (const { placement } of step.readings) {
        if (position.candidates.includes(placement)) {
          const next = this.#place(position, placement);
          if (this.#isCompletable(next)) {
            position = next;
          }
        }
      }
    }
    return {
      unreadPieceCount: sumBy(position.remaining, (count) => count),
      deepestStage:
        steps.length === 0
          ? null
          : (Math.max(...steps.map(({ stage }) => stage)) as ReadingStage),
      heaviestSpotWeight: Math.max(0, ...steps.map(({ weight }) => weight)),
      totalWeight: sumBy(steps, ({ weight }) => weight),
      firstStage: steps[0]?.stage ?? null,
    };
  }

  /**
   * 手当たりしだいに置いて、行き詰まったら戻す人が、最後まで埋まらない置き方を置いてしまう数の期待値。
   */
  estimateMistakes(order: TrialOrder): number {
    const counts: MistakeCounts = new Map();
    let position = this.#start;
    let expected = 0;
    while (!position.isFilled) {
      let tries = this.#listTries(position, order);
      let good = this.#filterCompletable(position, tries);
      if (good.length === 0) {
        // いちばん大きいピースの正しい所が、まだ角の無い所にある。
        expected += this.#countMistakesAfter(position, tries, order, counts);
        tries = position.cornerSpots[0]!;
        good = this.#filterCompletable(position, tries);
      }
      const wrong = tries.filter((candidate) => !good.includes(candidate));
      // 埋まる置き方が g 個あるとき、埋まらない1つがそのどれよりも先に来る割合は 1 / (g + 1)。
      expected +=
        this.#countMistakesAfter(position, wrong, order, counts) /
        (good.length + 1);
      position = this.#place(position, good[0]!);
    }
    return expected;
  }

  #filterCompletable(position: Position, spot: Spot): Spot {
    return spot.filter((candidate) =>
      this.#leadsToCompletion(position, candidate),
    );
  }

  #listTries(position: Position, order: TrialOrder): Spot {
    if (order === "largest-piece") {
      const largest = kindsByArea.find(
        (kind) => position.remaining[kind]! > 0,
      )!;
      const tries = this.#listPlacementsOfKind(position, largest);
      if (tries.length > 0) {
        return tries;
      }
    }
    return position.cornerSpots[0]!;
  }

  /** 埋まらない置き方 `wrong` のどれかを置いてから、全部が行き詰まりだと分かるまでに置く数の和。 */
  #countMistakesAfter(
    position: Position,
    wrong: Spot,
    order: TrialOrder,
    counts: MistakeCounts,
  ): number {
    return sumBy(wrong, (candidate) => {
      const next = this.#place(position, candidate);
      let count = counts.get(next);
      if (count === undefined) {
        if (counts.size >= MISTAKE_POSITION_LIMIT) {
          throw new TangramSearchLimitError();
        }
        count = next.isStuck
          ? 0
          : this.#countMistakesAfter(
              next,
              this.#listTries(next, order),
              order,
              counts,
            );
        counts.set(next, count);
      }
      return 1 + count;
    });
  }
}
