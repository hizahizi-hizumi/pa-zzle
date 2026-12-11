import {
  type RefObject,
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { TUTORIAL_CUE_HAND_ATTRIBUTE } from "@/components/TutorialCue";
import {
  readTutorialSpotlightAreaColor,
  TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE,
  TUTORIAL_SPOTLIGHT_ATTRIBUTE,
} from "@/components/TutorialSpotlight";
import { type CssColorRgba, readCssColorRgba } from "@/lib/css-color";
import { cn } from "@/lib/utils";

type TutorialFocusScrimProps = {
  /** `true` の間、覆いを出す。 */
  active: boolean;
  /** 抜く所を探す範囲。チュートリアルの画面そのもの。 */
  containerRef: RefObject<HTMLElement | null>;
  /**
   * 覆う範囲。
   * - `screen`（既定）: 画面全体。
   * - `area`: `TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE` の付いた要素（盤面）の形だけ。
   */
  scope?: "screen" | "area";
};

/** 覆いの座標で表した、抜く所の角丸の四角。 */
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

/** 画面全体を覆うときの塗り。暗い配色では `foreground` が明るい色になるので、`background` を濃く重ねる。 */
const screenScrimFillClassName = "fill-foreground/55 dark:fill-background/75";

/** 盤面だけを覆うときに、覆った所へ重ねる薄める色の濃さ。 */
const AREA_WASH_OPACITY = 0.6;

/**
 * 薄める色を、盤面の色から中ほどの明るさへどれだけ寄せるか。明るい盤面は少し沈め、暗い盤面は少し持ち上げる。
 * 盤面の色そのままで薄めると、地だけの所（空白のマス・行の帯）を抜いたとき、抜いた所と覆った所に差ができないため。
 */
const WASH_SHADE_RATIO = 0.3;

/** これより明るい盤面は沈め、暗い盤面は持ち上げる相対輝度。明度のほぼ中ほど。 */
const MIDDLE_RELATIVE_LUMINANCE = 0.18;

/** 盤面の色が読めないときに薄める色。 */
const fallbackWashColor = "white";

/** 盤面だけを覆うときの覆う範囲と、そこを薄める色。 */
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

/** 盤面の色として採らない地。透けている地は、その下の地の色で薄める。 */
function isSeeThroughColor(color: string): boolean {
  const rgba = readColorRgba(color);
  if (rgba === null) {
    return (
      color === "" || color === "transparent" || /^rgba\(.*,\s*0\)$/.test(color)
    );
  }
  return rgba[3] < 255;
}

/** 盤面の色。盤面部品が渡した色か、覆う範囲の要素の地の色。要素に地が無ければ、地のある祖先の色にする。 */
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

function shadeChannel(channel: number, pole: number): number {
  return Math.round(channel + (pole - channel) * WASH_SHADE_RATIO);
}

function shadeWashRgb(rgb: Rgb): Rgb {
  const pole = getRelativeLuminance(rgb) > MIDDLE_RELATIVE_LUMINANCE ? 0 : 255;
  const [red, green, blue] = rgb;
  return [
    shadeChannel(red, pole),
    shadeChannel(green, pole),
    shadeChannel(blue, pole),
  ];
}

/** 盤面の色を、薄める色にする。盤面の色を読めなければ、盤面の色のまま薄める。 */
function getWashColor(areaColor: string): string {
  const rgba = readColorRgba(areaColor);
  if (rgba === null) {
    return areaColor;
  }
  const [red, green, blue] = shadeWashRgb([rgba[0], rgba[1], rgba[2]]);
  return `rgb(${red}, ${green}, ${blue})`;
}

function readWashColor(element: HTMLElement): string {
  return getWashColor(readAreaColor(element));
}

/** 指のまわりを抜く丸を、指の置き場所の四角からどれだけ広げるか。縁をぼかして抜くので、指の絵の端までぼかしの内側に入る広さにする。 */
const HAND_HOLE_MARGIN_PX = 12;

function round(value: number): number {
  return Math.round(value * 2) / 2;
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

/** 底だけが丸いボトルのように、角ごとに違う角丸の物も、その形のまま抜く。 */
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
    // 抜く物の形のまま抜く。角の無い物は角の無いまま、角丸の物はその角ごとの角丸で抜き、覆いのための余白は足さない。
    const style = getComputedStyle(element);
    const maxRadius = Math.min(rect.width, rect.height) / 2;
    const [topLeft, topRight, bottomRight, bottomLeft] =
      cornerRadiusProperties.map((property) =>
        round(Math.min(Number.parseFloat(style[property]) || 0, maxRadius)),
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
  // スライドで空白へ入るタイルのように、抜く所が同じ形で重なったときは1つにまとめる。
  return [
    ...new Map(
      measured.map((entry) => [getHoleKey(entry.hole), entry]),
    ).values(),
  ];
}

function measureWashedAreas(
  svg: SVGSVGElement,
  container: HTMLElement,
): WashedArea[] {
  return measureElements(svg, container, TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE).map(
    ({ hole, element }) => ({ ...hole, washColor: readWashColor(element) }),
  );
}

/**
 * 指（`TutorialCue`）のまわりを、覆いから淡く抜く。
 * 指は盤面の物の中に描かれて覆いより上へ出せないので、抜かないと、抜いた物の外へ出た指だけが覆いで薄く分かれる。
 * - 指は押す・滑るしぐさで動き続けるので、React の描き直しを通さず、読んだフレームのうちに丸を直接書き換える。
 * - 現れたり消えたりする指は、その濃さに合わせて抜き、指が消えている間に抜いた跡だけが残らないようにする。
 * - くっきりした穴に見えないよう、縁はぼかす（`fill`）。
 */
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
    circle.setAttribute("fill", fill);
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

/**
 * チュートリアルの盤面や画面の覆い。各ゲームは抜く所に `TutorialSpotlight` を置くか `TUTORIAL_SPOTLIGHT_ATTRIBUTE` を付けるだけにし、覆いを描かない。
 *
 * 覆いは画面の一番上に置いた1枚の SVG に描き、抜く所は `<mask>` の四角で空ける。四角の角丸は抜く物の角丸に合わせる。
 * - 盤面の物は transform・will-change・アニメーションで重なりの文脈が分かれているので、物を z-index で覆いの上へ持ち上げる作りは文脈を越えられない。
 * - 抜く所ごとに外側へ大きく広がる box-shadow で覆いを作ると、離れた2つ目の抜く所を1つ目の影が塗りつぶし、合成レイヤーに載った物では影が巨大なレイヤーになる。
 * - SVG の mask は重なりの文脈にも合成レイヤーにも左右されず、抜く所がいくつあっても、重なっても1枚の覆いのまま崩れない。
 * 覆いは押した手を通すので、盤面の操作は覆いが無いときと同じに届く。
 */
export function TutorialFocusScrim({
  active,
  containerRef,
  scope = "screen",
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
      scope === "area" ? measureWashedAreas(svg, container) : [];
    const key = `${getHolesKey(next)}|${getAreasKey(nextAreas)}`;
    if (key !== holesKeyRef.current) {
      holesKeyRef.current = key;
      setHoles(next);
      setAreas(nextAreas);
    }
  }, [containerRef, scope, softHoleId]);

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
