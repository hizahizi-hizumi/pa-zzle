import {
  createProblemSeededRandom,
  type ProblemRandom,
  pickProblemValue,
  shuffleProblemValues,
} from "@/games/problem-seed";
import {
  ALL_SECTORS,
  doSpansOverlap,
  type SectorMask,
} from "@/games/tangram/problem/generation/eighth-turns";
import {
  measureOutlineSize,
  measureShortestEdge,
  toOutlinePolygon,
  traceOutline,
  uprightOutline,
} from "@/games/tangram/problem/generation/outline";
import type { PackedPoint } from "@/games/tangram/problem/generation/packed-point";
import {
  cornerAnchors,
  pieceCountsByKind,
  pieceShapes,
} from "@/games/tangram/problem/generation/piece-shapes";
import {
  createPlacedPiece,
  getCoveredSectors,
  measureContact,
  type PlacedPiece,
} from "@/games/tangram/problem/generation/placed-piece";
import type {
  DecimalPoint,
  TangramPolygon,
} from "@/games/tangram/puzzle/geometry";

/**
 * 影の候補の作り方。
 * - `mixesSideFamilies`: 45度違う向きのピースを混ぜるか。
 * - `attachmentChoiceCount`: ピースを1枚つなぐたびに見比べる付け方の数。多いほど、まとまった影になる。
 */
export type TangramCandidateConditions = Readonly<{
  mixesSideFamilies: boolean;
  attachmentChoiceCount: number;
}>;

const ATTACHMENT_ATTEMPT_LIMIT = 300;
/** つなぐピースが接する辺の長さの下限。長さの単位はどれも、いちばん小さい三角形の短い辺。 */
const SHORTEST_CONTACT = 0.9;
const CONTACT_TOLERANCE = 1e-6;

/** 影の大きさの上限。影の広さはいつも同じなので、これより長い影は細くなって読みが軽くなる。 */
export const TANGRAM_CANDIDATE_MAX_SIZE = { width: 6, height: 5 } as const;
/** これより短い辺は、置き方の狂いに見える。 */
const SHORTEST_EDGE = 0.4;
const CORNER_COUNT = { minimum: 4, maximum: 12 } as const;

/** まだ周りが埋まっていない角と、そのまわりの埋まった扇。 */
type OpenCorner = Readonly<{ point: PackedPoint; covered: SectorMask }>;

function listOpenCorners(pieces: readonly PlacedPiece[]): OpenCorner[] {
  const decimalPoints = new Map<PackedPoint, DecimalPoint>(
    pieces.flatMap((piece) =>
      piece.points.map(
        (point, index) => [point, piece.decimalPoints[index]!] as const,
      ),
    ),
  );
  return [...decimalPoints]
    .toSorted(([first], [second]) => first - second)
    .map(([point, decimalPoint]) => ({
      point,
      covered: pieces.reduce(
        (sectors, piece) =>
          sectors | getCoveredSectors(piece, point, decimalPoint),
        0,
      ),
    }))
    .filter(({ covered }) => covered !== ALL_SECTORS);
}

/** 置いてあるピースの角に角を合わせ、見比べた付け方のうち、接する辺がいちばん長いものを採る。 */
function attachPiece(
  pieces: readonly PlacedPiece[],
  kind: number,
  { mixesSideFamilies, attachmentChoiceCount }: TangramCandidateConditions,
  random: ProblemRandom,
): PlacedPiece | null {
  const anchors = cornerAnchors.filter(({ shape }) => {
    const { kind: shapeKind, sideFamily } = pieceShapes[shape]!;
    return shapeKind === kind && (mixesSideFamilies || sideFamily === 0);
  });
  if (pieces.length === 0) {
    return createPlacedPiece(pickProblemValue(anchors, random).shape, 0);
  }
  const openCorners = listOpenCorners(pieces);
  let best: { contact: number; piece: PlacedPiece } | null = null;
  let choiceCount = 0;
  for (let attempt = 0; attempt < ATTACHMENT_ATTEMPT_LIMIT; attempt += 1) {
    const { shape, corner, cover } = pickProblemValue(anchors, random);
    const { point, covered } = pickProblemValue(openCorners, random);
    if ((cover & covered) !== 0) {
      continue;
    }
    const piece = createPlacedPiece(
      shape,
      point - pieceShapes[shape]!.offsets[corner]!,
    );
    if (pieces.some(({ spans }) => doSpansOverlap(piece.spans, spans))) {
      continue;
    }
    const contact = pieces.reduce(
      (sum, other) => sum + measureContact(piece, other),
      0,
    );
    if (contact < SHORTEST_CONTACT) {
      continue;
    }
    choiceCount += 1;
    if (best === null || contact > best.contact + CONTACT_TOLERANCE) {
      best = { contact, piece };
    }
    if (choiceCount >= attachmentChoiceCount) {
      break;
    }
  }
  return best?.piece ?? null;
}

function arrangePieces(
  seed: string,
  conditions: TangramCandidateConditions,
): PlacedPiece[] | null {
  const random = createProblemSeededRandom(seed);
  const kinds = shuffleProblemValues(
    pieceCountsByKind.flatMap((count, kind) =>
      Array.from({ length: count }, () => kind),
    ),
    random,
  );
  const pieces: PlacedPiece[] = [];
  for (const kind of kinds) {
    const piece = attachPiece(pieces, kind, conditions, random);
    if (piece === null) {
      return null;
    }
    pieces.push(piece);
  }
  return pieces;
}

/** 7枚を1枚ずつつないだ影の輪郭。問題に使えない形になったら `null`。 */
export function generateTangramCandidate(
  seed: string,
  conditions: TangramCandidateConditions,
): TangramPolygon | null {
  const pieces = arrangePieces(seed, conditions);
  if (
    pieces === null ||
    (conditions.mixesSideFamilies &&
      new Set(pieces.map(({ sideFamily }) => sideFamily)).size === 1)
  ) {
    return null;
  }
  const traced = traceOutline(pieces);
  if (
    traced === null ||
    traced.length < CORNER_COUNT.minimum ||
    traced.length > CORNER_COUNT.maximum ||
    measureShortestEdge(traced) < SHORTEST_EDGE
  ) {
    return null;
  }
  const outline = uprightOutline(traced);
  const { width, height } = measureOutlineSize(outline);
  return width <= TANGRAM_CANDIDATE_MAX_SIZE.width &&
    height <= TANGRAM_CANDIDATE_MAX_SIZE.height
    ? toOutlinePolygon(outline)
    : null;
}

export const _private = { arrangePieces };
