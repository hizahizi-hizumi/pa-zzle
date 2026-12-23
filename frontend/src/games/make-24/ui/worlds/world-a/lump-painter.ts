import { getTemperature } from "@/games/make-24/ui/worlds/world-a/heat-colors";
import {
  type Drop,
  sampleDrops,
  traceContour,
} from "@/games/make-24/ui/worlds/world-a/heat-field";
import {
  getLumpDrops,
  LUMP_REACH,
} from "@/games/make-24/ui/worlds/world-a/lump-shapes";

const STEP = 0.95;

export const MERGE_MS = 340;
const CONTACT_MS = 120;
const SPLIT_MS = 220;
const REPEL_MS = 260;

type LumpRest = {
  /** 使った最初の数の個数。0 なら何も無い。 */
  count: number;
  heat: number;
};

type LumpMotion =
  | {
      kind: "merge" | "split";
      first: number;
      second: number;
      firstCount: number;
      secondCount: number;
    }
  | { kind: "repel"; first: number; second: number };

function clamp(value: number): number {
  return Math.min(Math.max(value, 0), 1);
}

function smooth(value: number): number {
  const ratio = clamp(value);
  return ratio * ratio * (3 - 2 * ratio);
}

function lerp(from: number, to: number, ratio: number): number {
  return from + (to - from) * ratio;
}

function lerpDrop(from: Drop, to: Drop, ratio: number): Drop {
  return {
    x: lerp(from.x, to.x, ratio),
    y: lerp(from.y, to.y, ratio),
    a: lerp(from.a, to.a, ratio),
    b: lerp(from.b, to.b, ratio),
  };
}

/** 先の塊がしずくになって走り、後の塊も引き寄せられ、首がつながって1つに落ち着く。 */
function getMergeFrame(
  {
    first,
    second,
    firstCount,
    secondCount,
  }: Extract<LumpMotion, { kind: "merge" | "split" }>,
  elapsedMs: number,
  settledHeat: number,
): { drops: Drop[]; reach: number; heat: number } {
  const goals = getLumpDrops(second, firstCount + secondCount);
  const starts = getLumpDrops(first, firstCount);
  const waits = getLumpDrops(second, secondCount);
  const run = smooth(elapsedMs / 235);
  const settle = smooth((elapsedMs - CONTACT_MS * 0.7) / 180);
  const ringTime = Math.max(elapsedMs - 215, 0);
  const ring =
    Math.sin((ringTime / (MERGE_MS - 215)) * Math.PI * 2) *
    0.055 *
    (1 - clamp(ringTime / (MERGE_MS - 215)));

  const runners = starts.map((start, index): Drop => {
    const goal = goals[index]!;
    const moved = lerpDrop(start, goal, run);
    // 走る間は表面張力で丸く縮まる。
    const round = Math.sqrt(start.a * start.b) * 0.8;
    const pinch = Math.sin(Math.PI * clamp(run * 1.05)) * 0.85;
    return {
      ...moved,
      a: lerp(moved.a, round, pinch),
      b: lerp(moved.b, round, pinch),
    };
  });
  const leader = runners[0]!;
  const lean = Math.sin(Math.PI * clamp(elapsedMs / 200)) * 0.09;
  const receivers = waits.map((wait, index): Drop => {
    const goal = goals[firstCount + index]!;
    const moved = lerpDrop(wait, goal, settle);
    return {
      ...moved,
      x: lerp(moved.x, leader.x, lean),
      y: lerp(moved.y, leader.y, lean),
    };
  });
  const tailRun = smooth((elapsedMs - 55) / 235);
  const tailSize = 9.5 * (1 - smooth((elapsedMs - 120) / 150));
  const tail =
    elapsedMs > 20 && tailSize > 0.8
      ? starts.map((start, index) => ({
          x: lerp(start.x, goals[index]!.x, tailRun),
          y: lerp(start.y, goals[index]!.y, tailRun),
          a: tailSize,
          b: tailSize,
        }))
      : [];
  const drops = [...runners, ...tail, ...receivers].map((drop) => ({
    ...drop,
    a: drop.a * (1 + ring),
    b: drop.b * (1 - ring),
  }));
  const stretch = Math.sin(Math.PI * clamp(elapsedMs / 300));
  return {
    drops,
    reach: LUMP_REACH + 12 * stretch,
    heat: lerp(
      1 + smooth(elapsedMs / 90),
      settledHeat,
      smooth((elapsedMs - 200) / 140),
    ),
  };
}

export type LumpPainter = ReturnType<typeof createLumpPainter>;

/** 塊の輪郭と、そのまわりの砂の明るさを、熱の等高線として描く。 */
export function createLumpPainter(svg: SVGSVGElement) {
  const find = (place: number, layer: string) =>
    svg.querySelector<SVGPathElement>(
      `[data-lump="${place}"][data-layer="${layer}"]`,
    )!;
  const layers = [0, 1, 2, 3].map((place) => ({
    sandFar: find(place, "sandFar"),
    grit: find(place, "grit"),
    sandNear: find(place, "sandNear"),
    rim: find(place, "rim"),
    skin: find(place, "skin"),
    crest: find(place, "crest"),
    core: find(place, "core"),
    scale: find(place, "scale"),
  }));

  let rests: readonly LumpRest[] = [];
  const heats = [0, 0, 0, 0];
  let motion: { move: LumpMotion; startedAt: number } | null = null;
  let frame = 0;
  let previousTime = 0;

  function paint(
    place: number,
    drops: readonly Drop[],
    heat: number,
    reach = LUMP_REACH,
    /** 砂を照らす広さの割合。しぼんでいく塊では小さくする。 */
    light = 1,
  ) {
    const paths = layers[place]!;
    if (drops.length === 0) {
      for (const path of Object.values(paths)) {
        path.setAttribute("d", "");
      }
      return;
    }
    const color = getTemperature(heat);
    const grid = sampleDrops(drops, reach, 11, STEP);
    const seed = place + 1;
    const draw = (
      layer: Exclude<keyof typeof paths, "grit" | "scale">,
      options: Parameters<typeof traceContour>[1],
    ) => {
      paths[layer].setAttribute("d", traceContour(grid, options));
      paths[layer].setAttribute("fill", color[layer]);
    };
    const outline = { amount: 1.7, scale: 0.062, seed };
    draw("sandFar", {
      level: 5.6 * color.spread * light,
      roughness: { amount: 1.4, scale: 0.08, seed: seed + 4 },
    });
    paths.grit.setAttribute("d", paths.sandFar.getAttribute("d") ?? "");
    draw("sandNear", {
      level: 2.6 * color.spread * light,
      roughness: { amount: 0.9, scale: 0.08, seed: seed + 8 },
    });
    draw("rim", { level: 0, roughness: outline });
    // 手前から見下ろすので、塊の手前側ほど冷えた肌が厚く見える。
    draw("skin", {
      level: -1,
      shiftY: -0.6,
      roughness: { ...outline, amount: 1.9, scale: 0.08 },
    });
    // 溶けると、肌のざらつきは消える。
    paths.scale.setAttribute("d", paths.rim.getAttribute("d") ?? "");
    paths.scale.style.opacity = String(clamp((2 - heat) / 2) * 0.75);
    draw("crest", {
      level: -2.2,
      shiftY: -1.1,
      roughness: { ...outline, amount: 2.4, scale: 0.09 },
    });
    draw("core", {
      level: -2.5,
      shiftY: 0.1,
      roughness: { ...outline, amount: 2.4, scale: 0.09 },
    });
  }

  function paintRest(place: number) {
    const rest = rests[place];
    paint(
      place,
      rest && rest.count > 0 ? getLumpDrops(place, rest.count) : [],
      heats[place]!,
    );
  }

  /** 合わさった塊は、選んだ熱さか、行き止まりの冷えた姿へ、そのまま落ち着く。 */
  function getSettledHeat(move: Extract<LumpMotion, { firstCount: number }>) {
    return move.kind === "merge" ? (rests[move.second]?.heat ?? 1) : 1;
  }

  function paintMotion(move: LumpMotion, elapsedMs: number): boolean {
    if (move.kind === "repel") {
      const bump = Math.sin(Math.PI * clamp(elapsedMs / REPEL_MS)) * 0.09;
      for (const [from, to] of [
        [move.first, move.second],
        [move.second, move.first],
      ] as const) {
        const target = getLumpDrops(to, 1)[0]!;
        paint(
          from,
          getLumpDrops(from, rests[from]?.count ?? 1).map((drop) => ({
            ...drop,
            x: lerp(drop.x, target.x, bump),
            y: lerp(drop.y, target.y, bump),
          })),
          heats[from]!,
        );
      }
      return elapsedMs < REPEL_MS;
    }
    const time =
      move.kind === "merge"
        ? elapsedMs
        : MERGE_MS * (1 - clamp(elapsedMs / SPLIT_MS)) * 0.65;
    const { drops, reach, heat } = getMergeFrame(
      move,
      time,
      getSettledHeat(move),
    );
    paint(move.first, [], 0);
    paint(move.second, drops, heat, reach);
    return elapsedMs < (move.kind === "merge" ? MERGE_MS : SPLIT_MS);
  }

  function tick(now: number) {
    frame = 0;
    const passed = Math.min(now - previousTime, 50);
    previousTime = now;
    const changed = new Set<number>();
    for (const [place, rest] of rests.entries()) {
      const gap = rest.heat - heats[place]!;
      if (gap !== 0) {
        const reachable = passed / 110;
        heats[place] =
          Math.abs(gap) <= reachable
            ? rest.heat
            : heats[place]! + Math.sign(gap) * reachable;
        changed.add(place);
      }
    }
    if (motion) {
      const { move, startedAt } = motion;
      changed.delete(move.first);
      changed.delete(move.second);
      if (move.kind !== "repel") {
        heats[move.second] = getSettledHeat(move);
        heats[move.first] = 0;
      }
      if (!paintMotion(move, now - startedAt)) {
        motion = null;
        changed.add(move.first);
        changed.add(move.second);
      }
    }
    for (const place of changed) {
      paintRest(place);
    }
    request();
  }

  function request() {
    const settled =
      !motion && rests.every((rest, place) => rest.heat === heats[place]);
    if (!settled && frame === 0) {
      frame = requestAnimationFrame(tick);
    }
  }

  return {
    paint,
    /** 落ち着いた姿を決める。`instant` なら動かさずに、すぐその姿にする。 */
    rest(next: readonly LumpRest[], instant: boolean) {
      // 描き直されただけなら、流れている途中の姿に触らない。
      const unchanged = next.every(
        ({ count, heat }, place) =>
          rests[place]?.count === count && rests[place]?.heat === heat,
      );
      if (unchanged) {
        return;
      }
      rests = next;
      if (instant) {
        motion = null;
        for (const [place, rest] of next.entries()) {
          heats[place] = rest.heat;
        }
      }
      for (const place of next.keys()) {
        if (
          !motion ||
          (place !== motion.move.first && place !== motion.move.second)
        ) {
          paintRest(place);
        }
      }
      previousTime = performance.now();
      request();
    },
    play(move: LumpMotion) {
      const now = performance.now();
      motion = { move, startedAt: now };
      previousTime = now;
      paintMotion(move, 0);
      request();
    },
    stop() {
      cancelAnimationFrame(frame);
      frame = 0;
    },
  };
}
