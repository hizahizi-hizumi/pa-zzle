import {
  type RefObject,
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import type { PlayGroundTone } from "@/components/play-ground-tone";
import { TUTORIAL_CUE_HAND_ATTRIBUTE } from "@/components/TutorialCue";
import {
  readTutorialSpotlightAreaColor,
  TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE,
  TUTORIAL_SPOTLIGHT_ATTRIBUTE,
} from "@/components/TutorialSpotlight";
import { type CssColorRgba, readCssColorRgba } from "@/lib/css-color";
import { cn } from "@/lib/utils";

type TutorialFocusScrimProps = {
  active: boolean;
  containerRef: RefObject<HTMLElement | null>;
  scope?: "screen" | "area";
  groundTone?: PlayGroundTone;
};

type Hole = {
  x: number;
  y: number;
  width: number;
  height: number;
  radii: {
    topLeft: number;
    topRight: number;
    bottomRight: number;
    bottomLeft: number;
  };
};

const cornerRadiusProperties = [
  "borderTopLeftRadius",
  "borderTopRightRadius",
  "borderBottomRightRadius",
  "borderBottomLeftRadius",
] as const;

// 暗い配色では foreground が明るい色になるため、覆いには background を使う。
const screenScrimFillClassName = "fill-foreground/55 dark:fill-background/75";

const AREA_WASH_OPACITY = 0.6;

// 地色そのままでは空白のマスなどを抜いても覆った所と差ができないため、盤面色を中ほどの明るさへ寄せる。
// 盤面から続く暗い地では、大きく寄せると覆った所が抜いた所より明るい面に見えるので、わずかにする。
const washShadeRatios = {
  light: 0.3,
  dark: 0.1,
} as const satisfies Record<PlayGroundTone, number>;

const MIDDLE_RELATIVE_LUMINANCE = 0.18;

const fallbackWashColor = "white";

type WashedArea = Hole & { washColor: string };

type Rgb = readonly [red: number, green: number, blue: number];

/** 覆いは描くたびに盤面の色を読み直すので、読んだ色を覚えておく。 */
const readColorRgbaCache = new Map<string, CssColorRgba | null>();

function readColorRgba(color: string): CssColorRgba | null {
  if (!readColorRgbaCache.has(color)) {
    readColorRgbaCache.set(color, readCssColorRgba(color));
  }
  return readColorRgbaCache.get(color) ?? null;
}

function isSeeThroughColor(color: string): boolean {
  const rgba = readColorRgba(color);
  if (rgba === null) {
    return (
      color === "" || color === "transparent" || /^rgba\(.*,\s*0\)$/.test(color)
    );
  }
  return rgba[3] < 255;
}

function readAreaColor(element: HTMLElement): string {
  const areaColor = readTutorialSpotlightAreaColor(element);
  if (areaColor !== null) {
    return areaColor;
  }
  for (
    let current: HTMLElement | null = element;
    current !== null;
    current = current.parentElement
  ) {
    const color = getComputedStyle(current).backgroundColor;
    if (!isSeeThroughColor(color)) {
      return color;
    }
  }
  return fallbackWashColor;
}

function linearizeChannel(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function getRelativeLuminance([red, green, blue]: Rgb): number {
  return (
    0.2126 * linearizeChannel(red) +
    0.7152 * linearizeChannel(green) +
    0.0722 * linearizeChannel(blue)
  );
}

function shadeChannel(channel: number, pole: number, ratio: number): number {
  return Math.round(channel + (pole - channel) * ratio);
}

function shadeWashRgb(rgb: Rgb, groundTone: PlayGroundTone): Rgb {
  const pole = getRelativeLuminance(rgb) > MIDDLE_RELATIVE_LUMINANCE ? 0 : 255;
  const [red, green, blue] = rgb;
  const ratio = washShadeRatios[groundTone];
  return [
    shadeChannel(red, pole, ratio),
    shadeChannel(green, pole, ratio),
    shadeChannel(blue, pole, ratio),
  ];
}

function getWashColor(areaColor: string, groundTone: PlayGroundTone): string {
  const rgba = readColorRgba(areaColor);
  if (rgba === null) {
    return areaColor;
  }
  const [red, green, blue] = shadeWashRgb(
    [rgba[0], rgba[1], rgba[2]],
    groundTone,
  );
  return `rgb(${red}, ${green}, ${blue})`;
}

function readWashColor(
  element: HTMLElement,
  groundTone: PlayGroundTone,
): string {
  return getWashColor(readAreaColor(element), groundTone);
}

/** 指のまわりを抜く丸を、指の置き場所の四角からどれだけ広げるか。縁をぼかして抜くので、指の絵の端までぼかしの内側に入る広さにする。 */
const HAND_HOLE_MARGIN_PX = 12;

function round(value: number): number {
  return Math.round(value * 2) / 2;
}

/** 計算後の角丸は、割合で決めた物では割合のまま返る。 */
function resolveCornerRadius(value: string, shortSide: number): number {
  const amount = Number.parseFloat(value) || 0;
  const radius = value.endsWith("%") ? (amount / 100) * shortSide : amount;
  return round(Math.min(radius, shortSide / 2));
}

function getHoleKey({ x, y, width, height, radii }: Hole): string {
  return [
    x,
    y,
    width,
    height,
    radii.topLeft,
    radii.topRight,
    radii.bottomRight,
    radii.bottomLeft,
  ].join(",");
}

function getHolePath({ x, y, width, height, radii }: Hole): string {
  const { topLeft, topRight, bottomRight, bottomLeft } = radii;
  const right = x + width;
  const bottom = y + height;
  return [
    `M${x + topLeft},${y}`,
    `H${right - topRight}`,
    `A${topRight},${topRight} 0 0 1 ${right},${y + topRight}`,
    `V${bottom - bottomRight}`,
    `A${bottomRight},${bottomRight} 0 0 1 ${right - bottomRight},${bottom}`,
    `H${x + bottomLeft}`,
    `A${bottomLeft},${bottomLeft} 0 0 1 ${x},${bottom - bottomLeft}`,
    `V${y + topLeft}`,
    `A${topLeft},${topLeft} 0 0 1 ${x + topLeft},${y}`,
    "Z",
  ].join(" ");
}

function measureHoles(
  svg: SVGSVGElement,
  container: HTMLElement,
  attribute: string,
): Hole[] {
  return measureElements(svg, container, attribute).map(({ hole }) => hole);
}

function measureElements(
  svg: SVGSVGElement,
  container: HTMLElement,
  attribute: string,
): { hole: Hole; element: HTMLElement }[] {
  const origin = svg.getBoundingClientRect();
  const measured = Array.from(
    container.querySelectorAll<HTMLElement>(`[${attribute}]`),
  ).flatMap((element) => {
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      return [];
    }
    const style = getComputedStyle(element);
    const shortSide = Math.min(rect.width, rect.height);
    const [topLeft, topRight, bottomRight, bottomLeft] =
      cornerRadiusProperties.map((property) =>
        resolveCornerRadius(style[property], shortSide),
      );
    return [
      {
        element,
        hole: {
          x: round(rect.left - origin.left),
          y: round(rect.top - origin.top),
          width: round(rect.width),
          height: round(rect.height),
          radii: {
            topLeft: topLeft ?? 0,
            topRight: topRight ?? 0,
            bottomRight: bottomRight ?? 0,
            bottomLeft: bottomLeft ?? 0,
          },
        } satisfies Hole,
      },
    ];
  });
  // スライドで空白へ入るタイルなど、別の対象が同じ位置と形を持つことがある。
  return [
    ...new Map(
      measured.map((entry) => [getHoleKey(entry.hole), entry]),
    ).values(),
  ];
}

function measureWashedAreas(
  svg: SVGSVGElement,
  container: HTMLElement,
  groundTone: PlayGroundTone,
): WashedArea[] {
  return measureElements(svg, container, TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE).map(
    ({ hole, element }) => ({
      ...hole,
      washColor: readWashColor(element, groundTone),
    }),
  );
}

// 指は盤面の物の中に描かれ、覆いの上へ出せない。動き続ける指は描き直しを待たず、そのフレームで穴を更新する。
function syncHandHoles(
  layer: SVGGElement,
  svg: SVGSVGElement,
  container: HTMLElement,
  fill: string,
): void {
  const origin = svg.getBoundingClientRect();
  const hands = container.querySelectorAll<HTMLElement>(
    `[${TUTORIAL_CUE_HAND_ATTRIBUTE}]`,
  );
  while (layer.childElementCount > hands.length) {
    layer.lastElementChild?.remove();
  }
  hands.forEach((hand, index) => {
    const circle =
      layer.children[index] ??
      layer.appendChild(
        document.createElementNS("http://www.w3.org/2000/svg", "circle"),
      );
    const rect = hand.getBoundingClientRect();
    const radius = Math.max(rect.width, rect.height) / 2 + HAND_HOLE_MARGIN_PX;
    circle.setAttribute("cx", String(rect.left + rect.width / 2 - origin.left));
    circle.setAttribute("cy", String(rect.top + rect.height / 2 - origin.top));
    circle.setAttribute("r", String(radius));
    // 縁をぼかし、くっきりした穴に見えないようにする。
    circle.setAttribute("fill", fill);
    // 指が消えている間に穴の跡だけが残らないようにする。
    circle.setAttribute("fill-opacity", getComputedStyle(hand).opacity);
  });
}

function getHolesKey(holes: readonly Hole[]): string {
  return holes.map(getHoleKey).join(";");
}

/**
 * 同じ色で薄める範囲を、1つの形にまとめる。範囲を1つずつ塗ると、範囲どうしが重なった所が二重に薄まり、継ぎ目が見えるため。
 * 範囲はどれも同じ向きに回る形なので、1つのパスにつなげると重なった所も1度だけ塗られる。
 */
function listWashes(
  areas: readonly WashedArea[],
): { washColor: string; path: string }[] {
  const paths = new Map<string, string[]>();
  for (const area of areas) {
    paths.set(area.washColor, [
      ...(paths.get(area.washColor) ?? []),
      getHolePath(area),
    ]);
  }
  return Array.from(paths, ([washColor, colorPaths]) => ({
    washColor,
    path: colorPaths.join(" "),
  }));
}

function getAreasKey(areas: readonly WashedArea[]): string {
  return areas.map((area) => `${getHoleKey(area)}/${area.washColor}`).join(";");
}

export function TutorialFocusScrim({
  active,
  containerRef,
  scope = "screen",
  groundTone = "light",
}: TutorialFocusScrimProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [holes, setHoles] = useState<readonly Hole[]>([]);
  const [areas, setAreas] = useState<readonly WashedArea[]>([]);
  const holesKeyRef = useRef("");
  const maskId = `tutorial-focus-scrim-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const softHoleId = `${maskId}-soft`;
  const handLayerRef = useRef<SVGGElement>(null);

  const updateHoles = useCallback(() => {
    const svg = svgRef.current;
    const container = containerRef.current;
    if (!svg || !container) {
      return;
    }
    if (handLayerRef.current) {
      syncHandHoles(
        handLayerRef.current,
        svg,
        container,
        `url(#${softHoleId})`,
      );
    }
    const next = measureHoles(svg, container, TUTORIAL_SPOTLIGHT_ATTRIBUTE);
    const nextAreas =
      scope === "area" ? measureWashedAreas(svg, container, groundTone) : [];
    const key = `${getHolesKey(next)}|${getAreasKey(nextAreas)}`;
    if (key !== holesKeyRef.current) {
      holesKeyRef.current = key;
      setHoles(next);
      setAreas(nextAreas);
    }
  }, [containerRef, groundTone, scope, softHoleId]);

  // 描く前に読み、抜く所が替わった瞬間に一言や印が覆いに隠れないようにする。覆いを消す間は、最後に抜いた所のまま消す。
  useLayoutEffect(() => {
    if (active) {
      updateHoles();
    }
  });

  // 動いている物（スライド・揺れ）にも追いつくよう、毎フレーム読む。
  useLayoutEffect(() => {
    if (!active || typeof window.requestAnimationFrame !== "function") {
      return;
    }
    let frame = window.requestAnimationFrame(function follow() {
      updateHoles();
      frame = window.requestAnimationFrame(follow);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [active, updateHoles]);

  return (
    <svg
      ref={svgRef}
      aria-hidden="true"
      data-tutorial-focus-scrim={active || undefined}
      className={cn(
        "pointer-events-none absolute top-0 left-0 z-30 h-[calc(100%+env(safe-area-inset-bottom))] w-full transition-opacity duration-(--duration-normal) ease-standard motion-reduce:transition-none",
        active ? "opacity-100" : "opacity-0",
      )}
    >
      <defs>
        <radialGradient id={softHoleId}>
          <stop offset="55%" stopColor="black" />
          <stop offset="100%" stopColor="black" stopOpacity="0" />
        </radialGradient>
        {/* 盤面の transform などで重なりの文脈が分かれ、z-index で覆いの上に出せない。複数の box-shadow は互いの穴を覆うため、SVG mask を使う。 */}
        <mask
          id={maskId}
          maskUnits="userSpaceOnUse"
          maskContentUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="100%"
          height="100%"
        >
          {scope === "screen" ? (
            <rect width="100%" height="100%" fill="white" />
          ) : (
            areas.map((area) => (
              <path key={getHoleKey(area)} d={getHolePath(area)} fill="white" />
            ))
          )}
          {holes.map((hole) => (
            <path key={getHoleKey(hole)} d={getHolePath(hole)} fill="black" />
          ))}
          <g ref={handLayerRef} />
        </mask>
      </defs>
      {scope === "screen" ? (
        <rect
          width="100%"
          height="100%"
          mask={`url(#${maskId})`}
          className={screenScrimFillClassName}
        />
      ) : (
        listWashes(areas).map(({ washColor, path }) => (
          <path
            key={washColor}
            d={path}
            mask={`url(#${maskId})`}
            fill={washColor}
            fillOpacity={AREA_WASH_OPACITY}
          />
        ))
      )}
    </svg>
  );
}

export const _private = { shadeWashRgb };
