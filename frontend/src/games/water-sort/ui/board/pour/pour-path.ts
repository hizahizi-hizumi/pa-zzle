import {
  getPouredRatio,
  type PourTiming,
} from "@/games/water-sort/ui/board/pour/pour-timing";
import { getLipReachingTiltDeg } from "@/games/water-sort/ui/board/pour/tilted-liquid";
import {
  getTubeGeometryOf,
  getTubeOutlinePoints,
  TUBE_FULL_SURFACE_Y,
  TUBE_HEIGHT,
  TUBE_RIM_HEIGHT,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

export type BottleRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

/** viewport の px。 */
export type PourBounds = {
  top: number;
  left: number;
  right: number;
};

export type PourDirection = 1 | -1;

type ScreenPoint = {
  x: number;
  y: number;
};

/** 位置は viewport の px、回転の中心は CSS の transform-origin: top と同じ。 */
export type PourPath = {
  direction: PourDirection;
  /** 注ぎ元の口の縁を合わせる viewport 座標。 */
  lip: ScreenPoint;
  source: BottleRect;
  liftY: number;
  hoverPx: number;
  sideRetreatPx: number;
  sourceSlotsBefore: number;
  sourceSlotsAfter: number;
  timing: PourTiming;
};

export type SourcePose = {
  x: number;
  y: number;
  tiltDeg: number;
  amount: number;
};

/** 口の縁の、注ぎ先に当てる角の丸み。 */
const RIM_LIP_INSET = 1;
const LIP_INSET_RATIO = 0.1;
const LIP_DROP_RATIO = 0.03;
/** 口の縁を注ぎ先の口の奥へずらす最大。奥の縁までは寄せず、流れを口の中に落とす。 */
const MAX_LIP_SHIFT_RATIO = 0.3;
/** 持って行く途中と戻す途中にわずかに大きくはみ出す分。 */
const LIP_SHIFT_MARGIN_PX = 1;
/** 幅 345 の盤面で、傾けた試験管を見出しにかけずに注ぐのに要る、試験管の口より上の空き。 */
export const POUR_HEADROOM = 26;
const EMPTYING_OVER_TILT_DEG = 2;
const EMPTYING_EXTRA_TILT_DEG = 3;
const HOVER_RATIO = 0.14;
const FLOW_CUT_TILT_DEG = 10;
const FLOW_CUT_MS = 60;
const RETREAT_RATIO = 0.1;
const SIDE_RETREAT_RATIO = 0.7;
const BOUNDS_SAMPLE_COUNT = 48;
const OVERFLOW_TOLERANCE_PX = 0.5;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function easeInOutCubic(value: number): number {
  const t = clamp01(value);
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

function easeOutCubic(value: number): number {
  return 1 - (1 - clamp01(value)) ** 3;
}

function smoothstep(value: number): number {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

function rotate(x: number, y: number, tiltDeg: number): ScreenPoint {
  const radian = (tiltDeg * Math.PI) / 180;
  const cos = Math.cos(radian);
  const sin = Math.sin(radian);
  return { x: x * cos - y * sin, y: x * sin + y * cos };
}

function toPivotOffset(source: BottleRect, x: number, y: number): ScreenPoint {
  const unit = source.width / getTubeGeometryOf(source).width;
  return { x: x * unit - source.width / 2, y: y * unit };
}

function getRimLip(source: BottleRect, direction: PourDirection) {
  return {
    x:
      direction > 0
        ? getTubeGeometryOf(source).width - RIM_LIP_INSET
        : RIM_LIP_INSET,
    y: TUBE_RIM_HEIGHT,
  };
}

function getTouchingTranslate(
  path: Pick<PourPath, "direction" | "lip" | "source">,
  tiltDeg: number,
): ScreenPoint {
  const rimLip = getRimLip(path.source, path.direction);
  const offset = toPivotOffset(path.source, rimLip.x, rimLip.y);
  const rotated = rotate(offset.x, offset.y, tiltDeg);
  return {
    x: path.lip.x - rotated.x - (path.source.left + path.source.width / 2),
    y: path.lip.y - rotated.y - path.source.top,
  };
}

function getPouringTilt(path: PourPath, elapsedMs: number) {
  const { timing, sourceSlotsBefore, sourceSlotsAfter, direction } = path;
  const flowProgress =
    (elapsedMs - timing.touchMs) / (timing.flowEndMs - timing.touchMs);
  const amount =
    sourceSlotsBefore -
    (sourceSlotsBefore - sourceSlotsAfter) * getPouredRatio(timing, elapsedMs);
  const lipReachingTiltDeg = getLipReachingTiltDeg(
    getTubeGeometryOf(path.source),
    amount,
  );
  // 残す液がある注ぎで口の縁に届く角度より深く傾けると、残っている液が口の縁より上に溜まり、
  // 注ぎ出している層ではなくその下の残す層が口に来て、流れと口元の色が食い違う。
  if (sourceSlotsAfter > 0) {
    return { tiltDeg: direction * lipReachingTiltDeg, amount };
  }
  // 空にするときは最後のしずくまで落ちるよう深く傾ける。
  const overTilt =
    EMPTYING_OVER_TILT_DEG * smoothstep(flowProgress / 0.15) +
    EMPTYING_EXTRA_TILT_DEG * smoothstep(flowProgress);
  return { tiltDeg: direction * (lipReachingTiltDeg + overTilt), amount };
}

export function getSourcePose(path: PourPath, elapsedMs: number): SourcePose {
  const { timing, sourceSlotsBefore, sourceSlotsAfter, liftY } = path;

  if (elapsedMs < timing.touchMs) {
    const progress = clamp01(elapsedMs / timing.touchMs);
    const eased = easeInOutCubic(progress);
    const arrivalTilt = getPouringTilt(path, timing.touchMs).tiltDeg;
    const arrival = getTouchingTranslate(path, arrivalTilt);
    return {
      x: arrival.x * eased,
      y:
        liftY +
        (arrival.y - liftY) * eased -
        path.hoverPx * Math.sin(Math.PI * progress),
      tiltDeg: arrivalTilt * easeInOutCubic((progress - 0.1) / 0.9),
      amount: sourceSlotsBefore,
    };
  }

  if (elapsedMs < timing.flowEndMs) {
    const { tiltDeg, amount } = getPouringTilt(path, elapsedMs);
    const translate = getTouchingTranslate(path, tiltDeg);
    return { ...translate, tiltDeg, amount };
  }

  // 最後のしずくが落ちる間、口を合わせた姿を保つために起こして流れを切る。
  const sinceFlowEnd = elapsedMs - timing.flowEndMs;
  const endTilt = getPouringTilt(path, timing.flowEndMs).tiltDeg;
  const cutTilt = endTilt - path.direction * FLOW_CUT_TILT_DEG;
  if (sinceFlowEnd < FLOW_CUT_MS) {
    const tiltDeg =
      endTilt + (cutTilt - endTilt) * easeOutCubic(sinceFlowEnd / FLOW_CUT_MS);
    return {
      ...getTouchingTranslate(path, tiltDeg),
      tiltDeg,
      amount: sourceSlotsAfter,
    };
  }
  const progress = clamp01(
    (sinceFlowEnd - FLOW_CUT_MS) /
      (timing.durationMs - timing.flowEndMs - FLOW_CUT_MS),
  );
  const cut = getTouchingTranslate(path, cutTilt);
  // 起こすと試験管が回す中心の下へ垂れるので、起こすのと同じく初めに速く持ち上げ、ほかの試験管に重ねない。
  const remaining = (1 - progress) ** 2;
  // 栓を差す注ぎ先の口を空けるため、注ぎ元側へ離れる。
  const retreat = Math.sin(Math.PI * progress);
  return {
    x: cut.x * remaining - path.direction * path.sideRetreatPx * retreat,
    y: cut.y * remaining - path.source.height * RETREAT_RATIO * retreat,
    tiltDeg: cutTilt * (1 - easeOutCubic(progress / 0.75)),
    amount: sourceSlotsAfter,
  };
}

/** 注ぎ先は満杯でないので最上段が空いている。口の縁はその半ばまでに収める。 */
function getMaxExtraDropPx(destination: BottleRect): number {
  const { slotHeight } = getTubeGeometryOf(destination);
  return (
    destination.height *
    ((TUBE_FULL_SURFACE_Y + slotHeight / 2) / TUBE_HEIGHT - LIP_DROP_RATIO)
  );
}

type Overflow = {
  side: number;
  top: number;
};

/** 持ち上げた姿から離れるまでは検査範囲に含めない。 */
function getOverflow(
  path: PourPath,
  bounds: PourBounds,
  startMs = path.timing.touchMs / 2,
): Overflow {
  const points = getTubeOutlinePoints(getTubeGeometryOf(path.source)).map(
    ([x, y]) => toPivotOffset(path.source, x, y),
  );
  const pivotX = path.source.left + path.source.width / 2;
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  const endMs = path.timing.durationMs;
  for (let index = 0; index <= BOUNDS_SAMPLE_COUNT; index += 1) {
    const pose = getSourcePose(
      path,
      startMs + ((endMs - startMs) * index) / BOUNDS_SAMPLE_COUNT,
    );
    for (const point of points) {
      const rotated = rotate(point.x, point.y, pose.tiltDeg);
      const x = pivotX + pose.x + rotated.x;
      const y = path.source.top + pose.y + rotated.y;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
    }
  }
  return {
    side: Math.max(0, bounds.left - minX) + Math.max(0, maxX - bounds.right),
    top: Math.max(0, bounds.top - minY),
  };
}

function getTotalOverflow({ side, top }: Overflow): number {
  return side + top;
}

export type PourPathInput = {
  source: BottleRect;
  liftY: number;
  destination: BottleRect;
  bounds: PourBounds;
  sourceSlotsBefore: number;
  sourceSlotsAfter: number;
  timing: PourTiming;
  occupiedDirection: PourDirection | null;
};

function createPath(
  input: PourPathInput,
  direction: PourDirection,
  hoverPx: number,
  extraDropPx: number,
  sideRetreatPx: number,
  lipShiftPx = 0,
): PourPath {
  const { destination } = input;
  return {
    direction,
    lip: {
      x:
        destination.left +
        destination.width / 2 -
        direction * (destination.width * LIP_INSET_RATIO - lipShiftPx),
      // 注ぎ先の口の縁にわずかに重ね、触れて見せる。
      y: destination.top + destination.height * LIP_DROP_RATIO + extraDropPx,
    },
    source: input.source,
    liftY: input.liftY,
    hoverPx,
    sideRetreatPx,
    sourceSlotsBefore: input.sourceSlotsBefore,
    sourceSlotsAfter: input.sourceSlotsAfter,
    timing: input.timing,
  };
}

/**
 * 注ぎ元の側から注ぎ先へ口を倒すのを基本にし、それでは見出しや画面の端にはみ出すなら逆の側から注ぐ。
 * 持って行く途中の持ち上げや、戻す途中に注ぎ元の側へ離す動きがはみ出すなら、それをしない。
 * それでも、上の段で深く傾けて口の上の縁と試験管の底が見出しにかかるなら、口の縁を注ぎ先の口の中へ下ろし、
 * 長い試験管を倒して底が画面の端を出るなら、口の縁を注ぎ先の口の奥へずらす。
 * 逆の側へ回ると、注ぎ先を通り越して栓の閉まる所を隠すので、この当て方を先に試す。
 */
export function planPourPath(input: PourPathInput): PourPath {
  const { source, destination, occupiedDirection, bounds } = input;
  const preferred: PourDirection =
    destination.left + destination.width / 2 >= source.left + source.width / 2
      ? 1
      : -1;
  const directions: PourDirection[] =
    occupiedDirection === preferred
      ? [-preferred as PourDirection, preferred]
      : [preferred, -preferred as PourDirection];
  const hovers = [source.height * HOVER_RATIO, 0];
  const retreats = [source.width * SIDE_RETREAT_RATIO, 0];

  const candidates: { path: PourPath; overflow: number }[] = [];
  function fits(path: PourPath): boolean {
    const overflow = getTotalOverflow(getOverflow(path, bounds));
    candidates.push({ path, overflow });
    return overflow <= OVERFLOW_TOLERANCE_PX;
  }

  for (const direction of directions) {
    for (const hoverPx of hovers) {
      for (const sideRetreatPx of retreats) {
        const path = createPath(input, direction, hoverPx, 0, sideRetreatPx);
        if (fits(path)) {
          return path;
        }
      }
    }
    const unlowered = createPath(input, direction, 0, 0, 0);
    const { side, top } = getOverflow(unlowered, bounds, input.timing.touchMs);
    const path = createPath(
      input,
      direction,
      0,
      Math.min(top, getMaxExtraDropPx(destination)),
      0,
      side > 0
        ? Math.min(
            side + LIP_SHIFT_MARGIN_PX,
            destination.width * MAX_LIP_SHIFT_RATIO,
          )
        : 0,
    );
    if (fits(path)) {
      return path;
    }
  }
  const [least] = [...candidates].sort((a, b) => a.overflow - b.overflow);
  return least?.path ?? createPath(input, preferred, 0, 0, 0);
}

export const _private = { getOverflow, getRimLip };
