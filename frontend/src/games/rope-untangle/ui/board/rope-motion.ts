import type { RopeUntanglePoint } from "@/games/rope-untangle/puzzle/board-geometry";
import {
  createRopeCurve,
  getDirection,
  getDistance,
  type RopeCurve,
} from "@/games/rope-untangle/puzzle/board-geometry";
import {
  getSagDirection,
  mixPoints,
  movePoint,
} from "@/games/rope-untangle/ui/board/rope-curve";

export type RopeEndIndex = 0 | 1;

export type RopeMotion = { ropeId: number; startedAt: number } & (
  | {
      /** 端が、前に描いた所から今の穴へ滑る。 */
      type: "slide";
      endIndex: RopeEndIndex;
      from: RopeUntanglePoint;
    }
  | {
      /** 動かせないロープが、押した端へ引かれて張り、戻る。 */
      type: "tug";
      endIndex: RopeEndIndex;
      pinned: boolean;
    }
  /** ほどけたロープの張りが抜けて、たるみ、落ち着く。 */
  | { type: "loosen" }
);

/** 行き先へ滑る間に次の操作をしても待たせないよう、目で追えるいちばん短い長さにする。 */
export const SLIDE_MS = 180;
const TUG_MS = 380;
const LOOSEN_MS = 760;

const motionDurations = {
  slide: SLIDE_MS,
  tug: TUG_MS,
  loosen: LOOSEN_MS,
} as const satisfies Record<RopeMotion["type"], number>;

// 長さはどれも盤の座標。
/** 張ったとき、押した端が穴から外へ出る長さ。 */
const TUG_END_SHIFT = 5;
/** 張ったとき、曲がりを両端を結ぶ線へ近づける割合。 */
const TUG_STRAIGHTENING = 0.55;
const TUG_QUIVER = 12;
const LOOSEN_SAG = 110;
/** 短いロープが折れて見えないよう、両端の間の長さに対する割合の上限を付ける。 */
const LOOSEN_SAG_SHARE = 0.75;

/** ほどけた光が、ロープの真ん中から両端へ届くまでの、動き全体に対する割合。 */
const LOOSEN_LIGHT_SHARE = 0.6;
/** 光の長さの半分。ロープの長さに対する割合。 */
const LOOSEN_LIGHT_REACH = 0.16;
const LOOSEN_END_GROWTH = 0.35;

function getProgress({ type, startedAt }: RopeMotion, now: number): number {
  return Math.min(1, Math.max(0, now - startedAt) / motionDurations[type]);
}

export function isRopeMotionFinished(motion: RopeMotion, now: number): boolean {
  return getProgress(motion, now) === 1;
}

function easeOut(progress: number): number {
  return 1 - (1 - progress) ** 3;
}

/** 0 から始まり、`swings` 回揺れながら小さくなって 0 で終わる。 */
function swing(progress: number, swings: number): number {
  return (
    Math.sin(progress * swings * 2 * Math.PI) *
    Math.exp(-3 * progress) *
    (1 - progress)
  );
}

/** 素早く張り切って 1 になり、ゆっくり 0 へ戻る。 */
function getTension(progress: number): number {
  const peak = 0.22;
  return progress < peak
    ? easeOut(progress / peak)
    : (1 - (progress - peak) / (1 - peak)) ** 2;
}

function tugRope(
  curve: RopeCurve,
  { endIndex, pinned }: Extract<RopeMotion, { type: "tug" }>,
  progress: number,
): RopeCurve {
  const { from, to, control } = curve;
  const tension = getTension(progress);
  const quivered = movePoint(
    mixPoints(control, mixPoints(from, to, 0.5), TUG_STRAIGHTENING * tension),
    getSagDirection(curve),
    TUG_QUIVER * swing(progress, 3),
  );
  const shift = pinned ? 0 : TUG_END_SHIFT * tension;
  return {
    from:
      endIndex === 0
        ? movePoint(from, getDirection(control, from), shift)
        : from,
    control: quivered,
    to: endIndex === 1 ? movePoint(to, getDirection(control, to), shift) : to,
  };
}

/** 動きの途中の、端の位置。揺れて戻るだけの動きは入れない。 */
export function locateSlidingEnd(
  motions: readonly RopeMotion[],
  ropeId: number,
  endIndex: RopeEndIndex,
  destination: RopeUntanglePoint,
  now: number,
): RopeUntanglePoint {
  const slide = motions.find(
    (motion) =>
      motion.type === "slide" &&
      motion.ropeId === ropeId &&
      motion.endIndex === endIndex,
  );
  return slide?.type === "slide"
    ? mixPoints(slide.from, destination, easeOut(getProgress(slide, now)))
    : destination;
}

function applyMotion(
  curve: RopeCurve,
  motion: RopeMotion,
  now: number,
): RopeCurve {
  const progress = getProgress(motion, now);
  switch (motion.type) {
    case "slide":
      return curve;
    case "tug":
      return tugRope(curve, motion, progress);
    case "loosen":
      return {
        from: curve.from,
        control: movePoint(
          curve.control,
          getSagDirection(curve),
          Math.min(
            LOOSEN_SAG,
            getDistance(curve.from, curve.to) * LOOSEN_SAG_SHARE,
          ) * swing(progress, 1.5),
        ),
        to: curve.to,
      };
  }
}

/** 両端の位置を決めたロープに、張る動きとたるむ動きを足す。 */
export function shapeRope(
  from: RopeUntanglePoint,
  to: RopeUntanglePoint,
  ropeId: number,
  motions: readonly RopeMotion[],
  now: number,
): RopeCurve {
  return motions
    .filter((motion) => motion.ropeId === ropeId)
    .reduce(
      (curve, motion) => applyMotion(curve, motion, now),
      createRopeCurve(from, to),
    );
}

function findLoosening(
  ropeId: number,
  motions: readonly RopeMotion[],
): RopeMotion | undefined {
  return motions.find(
    (motion) => motion.type === "loosen" && motion.ropeId === ropeId,
  );
}

/** ほどけたロープの真ん中から両端へ走る光の、始まりと終わり。ロープの `from` で 0、`to` で 1。 */
export function listLooseningLights(
  ropeId: number,
  motions: readonly RopeMotion[],
  now: number,
): (readonly [start: number, end: number])[] {
  const motion = findLoosening(ropeId, motions);
  const progress =
    motion === undefined ? 1 : getProgress(motion, now) / LOOSEN_LIGHT_SHARE;
  if (progress >= 1) {
    return [];
  }
  const shift = progress * (0.5 + LOOSEN_LIGHT_REACH);
  const start = Math.max(0, shift - LOOSEN_LIGHT_REACH);
  const end = Math.min(0.5, shift + LOOSEN_LIGHT_REACH);
  return start === 0
    ? [[0.5 - end, 0.5 + end]]
    : [
        [0.5 - end, 0.5 - start],
        [0.5 + start, 0.5 + end],
      ];
}

/** ほどけたロープの、光が届いて弾む端の大きさ。ふだんは 1。 */
export function getLooseningEndScale(
  ropeId: number,
  motions: readonly RopeMotion[],
  now: number,
): number {
  const motion = findLoosening(ropeId, motions);
  if (motion === undefined) {
    return 1;
  }
  const arrival = LOOSEN_LIGHT_SHARE / 2;
  const progress = (getProgress(motion, now) - arrival) / (1 - arrival);
  return progress <= 0 || progress >= 1
    ? 1
    : 1 + LOOSEN_END_GROWTH * Math.sin(Math.PI * progress);
}

export const _private = { TUG_MS, LOOSEN_MS };
