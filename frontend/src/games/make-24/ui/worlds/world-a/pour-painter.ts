import { placeCenters } from "@/games/make-24/ui/worlds/world-a/foundry-layout";
import { getTemperature } from "@/games/make-24/ui/worlds/world-a/heat-colors";
import type { LumpPainter } from "@/games/make-24/ui/worlds/world-a/lump-painter";
import { getLumpDrops } from "@/games/make-24/ui/worlds/world-a/lump-shapes";
import {
  digitsFlows,
  getRunnerMouth,
  getRunnerPaths,
} from "@/games/make-24/ui/worlds/world-a/mold-shapes";

// クリアの音は、約0.7・0.8・0.9秒で段が上がり、約1.0秒で仕上げが鳴る。
const MELT_START = 360;
const DRAIN_END = 760;
const GATE_REACHED = 640;
const RUNNER_EMPTY = 960;
const FILLED = 1000;
const GOLD_END = 1180;
const APPROACH_START = 1080;
const APPROACH_END = 1520;
const GLINT_START = 1480;
export const POUR_MS = 1960;

const LUMP_COUNT = 4;

const gold = {
  rim: "#8f520c",
  skin: "#d8962a",
  crest: "#ffeab0",
  core: "#f6c247",
  sandNear: "#5c4524",
  sandFar: "#493823",
  sandRim: "#3c2f22",
};

/** 固まった24へ寄った時の、大きさと位置。 */
export const APPROACH_SCALE = 1.9;
const DIGITS_CENTER = { x: 50.5, y: 12.5 };
const APPROACH_CENTER = { x: 50, y: 44 };

function clamp(value: number): number {
  return Math.min(Math.max(value, 0), 1);
}

function progress(time: number, start: number, end: number): number {
  return clamp((time - start) / (end - start));
}

function mix(from: number, to: number, ratio: number): number {
  return from + (to - from) * ratio;
}

function easeOut(ratio: number): number {
  return 1 - (1 - ratio) ** 3;
}

function easeInOut(ratio: number): number {
  return ratio * ratio * (3 - 2 * ratio);
}

function mixColor(from: string, to: string, ratio: number): string {
  return ratio >= 1
    ? to
    : `color-mix(in srgb, ${to} ${Math.round(ratio * 100)}%, ${from})`;
}

/** 塊が溶け落ち、湯道を通って24の彫りを満たし、金に固まるまでの、`time` ミリ秒目の姿を描く。 */
export function paintPour(
  svg: SVGSVGElement,
  lumps: LumpPainter,
  place: number,
  time: number,
) {
  const each = (part: string, change: (element: SVGElement) => void) => {
    for (const element of svg.querySelectorAll<SVGElement>(
      `[data-pour="${part}"]`,
    )) {
      change(element);
    }
  };

  // 塊は湯道の口へ引かれながら、しぼんで無くなる。
  if (time >= MELT_START) {
    const drained = easeInOut(progress(time, MELT_START, DRAIN_END));
    const { y } = placeCenters[place]!;
    const mouth = getRunnerMouth(place);
    const drops =
      drained >= 1
        ? []
        : getLumpDrops(place, LUMP_COUNT).map((drop) => ({
            x: mix(drop.x, mouth, drained),
            y: mix(drop.y, y, drained),
            a: mix(drop.a, mix(13, 0.8, drained), drained),
            b: mix(drop.b, mix(13, 0.8, drained), drained),
          }));
    lumps.paint(
      place,
      drops,
      1 + progress(time, MELT_START, MELT_START + 120),
      4 + 6 * Math.sin(Math.PI * drained),
      1 - drained * 0.8,
    );
  }

  const paths = getRunnerPaths(place);
  const head = easeInOut(progress(time, MELT_START + 40, GATE_REACHED));
  const tail = easeInOut(progress(time, DRAIN_END - 120, RUNNER_EMPTY));
  each("runner", (element) => {
    element.setAttribute("d", paths[Number(element.dataset.branch)]!);
    element.setAttribute(
      "stroke-dasharray",
      `0 ${tail} ${Math.max(head - tail, 0)} 2`,
    );
    element.style.visibility = head > tail ? "visible" : "hidden";
  });

  const filled = progress(time, GATE_REACHED, FILLED);
  each("reveal", (element) => {
    const { start, end } = digitsFlows[Number(element.dataset.flow)]!;
    const flowed = progress(filled, start, end);
    element.setAttribute("stroke-dasharray", `${flowed} 2`);
    element.style.visibility = flowed > 0 ? "visible" : "hidden";
  });

  const molten = getTemperature(2 - 0.8 * progress(time, GATE_REACHED, FILLED));
  const solid = progress(time, FILLED, GOLD_END);
  for (const layer of [
    "rim",
    "skin",
    "crest",
    "core",
    "sandNear",
    "sandFar",
  ] as const) {
    each(layer, (element) => {
      element.setAttribute("fill", mixColor(molten[layer], gold[layer], solid));
    });
  }
  each("sandRim", (element) => {
    element.setAttribute("fill", mixColor("#38281f", gold.sandRim, solid));
  });
  // 満ちると、彫りの縁は金属の光に溶け込む。
  each("lip", (element) => {
    element.setAttribute("fill", mixColor("#8d7768", gold.sandNear, solid));
  });
  each("facet", (element) => {
    element.style.opacity = String(solid);
  });
  each("light", (element) => {
    element.style.opacity = String(easeOut(filled));
  });

  // 役目を終えた湯道とくぼみは砂に戻り、24だけが残る。
  const approach = easeInOut(progress(time, APPROACH_START, APPROACH_END));
  each("channels", (element) => {
    element.style.opacity = String(
      1 - progress(time, APPROACH_START - 60, APPROACH_START + 200),
    );
  });
  const scale = 1 + (APPROACH_SCALE - 1) * approach;
  const x = DIGITS_CENTER.x + (APPROACH_CENTER.x - DIGITS_CENTER.x) * approach;
  const y = DIGITS_CENTER.y + (APPROACH_CENTER.y - DIGITS_CENTER.y) * approach;
  each("mold", (element) => {
    element.setAttribute(
      "transform",
      `translate(${x} ${y}) scale(${scale}) translate(${-DIGITS_CENTER.x} ${-DIGITS_CENTER.y})`,
    );
  });
  const glint = progress(time, GLINT_START, POUR_MS);
  each("glint", (element) => {
    element.setAttribute("transform", `translate(${20 + 62 * glint} 0)`);
    element.style.visibility = glint > 0 && glint < 1 ? "visible" : "hidden";
  });
}
