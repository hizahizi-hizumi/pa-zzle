import type { SkyscrapersSide } from "@/games/skyscrapers/puzzle/board";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

/** 光が1マス進む時間。いちばん大きい街でも、次の操作までに奥へ届く長さにする。 */
const LIGHT_STEP_MS = 45;
const LIGHT_REACH_MS = 110;
const LIGHT_TRAVEL_EASING = "linear";

const lampStartTransforms = {
  left: { transform: "scaleX(0)", transformOrigin: "left" },
  right: { transform: "scaleX(0)", transformOrigin: "right" },
  top: { transform: "scaleY(0)", transformOrigin: "top" },
  bottom: { transform: "scaleY(0)", transformOrigin: "bottom" },
} as const satisfies Record<SkyscrapersSide, Keyframe>;

export type LightRun = { animations: readonly Animation[]; endMs: number };

function listStarted(
  animations: readonly (Animation | undefined)[],
): Animation[] {
  return animations.filter((animation) => animation !== undefined);
}

export type SightlineRun = {
  side: SkyscrapersSide;
  lotCount: number;
  startMs: number;
};

/** 札から奥へ光を走らせ、届いた所から順に、見えるビルを光らせ、隠れるビルを陰にする。 */
export function animateSightline(
  board: HTMLElement,
  { side, lotCount, startMs }: SightlineRun,
): LightRun {
  if (prefersReducedMotion()) {
    return { animations: [], endMs: startMs };
  }
  const { transform, transformOrigin } = lampStartTransforms[side];
  const travelMs = LIGHT_STEP_MS * lotCount;
  const lampAnimation = board.querySelector("[data-sight-lamp]")?.animate?.(
    [
      { transform, transformOrigin },
      { transform: "none", transformOrigin },
    ],
    {
      duration: travelMs,
      delay: startMs,
      easing: LIGHT_TRAVEL_EASING,
      fill: "backwards",
    },
  );

  function animateArrivals(
    selector: string,
    keyframes: Keyframe[],
  ): (Animation | undefined)[] {
    return Array.from(board.querySelectorAll(selector), (element) => {
      const distance = Number(element.getAttribute("data-sight-distance"));
      return element.animate?.(keyframes, {
        duration: LIGHT_REACH_MS,
        delay: startMs + LIGHT_STEP_MS * (distance + 0.5),
        easing: MOTION_EASING.standard,
        fill: "backwards",
      });
    });
  }

  return {
    animations: listStarted([
      lampAnimation,
      ...animateArrivals("[data-sight-unlit]", [
        { opacity: 1 },
        { opacity: 0 },
      ]),
      ...animateArrivals("[data-sight-shade]", [
        { opacity: 0 },
        { opacity: 1 },
      ]),
    ]),
    endMs: startMs + travelMs + LIGHT_REACH_MS,
  };
}

/** 数えられるよう、いちばん奥のビルがともった後も、全部を一緒に見せておく時間。 */
const GLOW_HOLD_MS = 480;
/** 窓の色は壁の色を通って変わり、ゆっくり変えると窓が無くなって見えるので、つけるのも消すのも素早くする。 */
const GLOW_SWITCH_MS = 60;
const SIGN_FADE_MS = 200;

/** 外の数字を押して見たときの、見えるビルと同じ色。 */
const buildingGlowFills = {
  "[data-wall]": "var(--city-visible-wall)",
  "[data-side-wall]": "var(--city-visible-side-wall)",
  "[data-windows]": "var(--city-lit-window)",
  // 重複の赤い屋上には付いていない印なので、赤は明かりの間も変わらない。
  "[data-roof]": "var(--city-visible-roof)",
} as const;

function animateGlow(
  element: Element | null | undefined,
  color: Keyframe,
  startMs: number,
  endMs: number,
): Animation | undefined {
  const duration = endMs - startMs;
  const switchOffset = GLOW_SWITCH_MS / duration;
  return element?.animate?.(
    [
      {},
      { ...color, offset: switchOffset },
      { ...color, offset: 1 - switchOffset },
      {},
    ],
    { duration, delay: startMs },
  );
}

export type MatchedSightline = {
  /** 数字の札を引く `data-clue` の値。 */
  clueKey: string;
  visibleBuildings: readonly { cellIndex: number; distance: number }[];
  startMs: number;
};

/** 全部建って数字と合った札から光を送り、見えるビルを手前から順にともし、全部を一緒に消す。 */
export function animateMatchedSightline(
  board: HTMLElement,
  { clueKey, visibleBuildings, startMs }: MatchedSightline,
): LightRun {
  if (prefersReducedMotion()) {
    return { animations: [], endMs: startMs };
  }
  function getArrivalMs(distance: number): number {
    return startMs + LIGHT_STEP_MS * (distance + 1);
  }
  const lastDistance = Math.max(
    0,
    ...visibleBuildings.map(({ distance }) => distance),
  );
  const endMs = getArrivalMs(lastDistance) + GLOW_HOLD_MS;

  const sign = board.querySelector(`[data-clue="${clueKey}"] [data-clue-sign]`);
  const signFade = sign?.animate?.(
    [
      { opacity: 1 },
      { opacity: 1, offset: endMs / (endMs + SIGN_FADE_MS) },
      {},
    ],
    { duration: endMs + SIGN_FADE_MS },
  );
  const signFaces = Array.from(
    sign?.querySelectorAll("[data-sign-face]") ?? [],
    (face) =>
      animateGlow(
        face,
        {
          fill: "var(--city-viewed-sign)",
          stroke: "var(--city-viewed-sign)",
        },
        startMs,
        endMs,
      ),
  );
  const buildingGlows = visibleBuildings.flatMap(({ cellIndex, distance }) => {
    const arrivalMs = getArrivalMs(distance);
    const building = board.querySelector(`[data-building="${cellIndex}"]`);
    return [
      animateGlow(
        board.querySelector(`[data-lot="${cellIndex}"]`),
        { fill: "var(--city-lamp)" },
        arrivalMs,
        endMs,
      ),
      ...Object.entries(buildingGlowFills).map(([selector, fill]) =>
        animateGlow(
          building?.querySelector(selector),
          { fill },
          arrivalMs,
          endMs,
        ),
      ),
    ];
  });
  return {
    animations: listStarted([signFade, ...signFaces, ...buildingGlows]),
    endMs,
  };
}
