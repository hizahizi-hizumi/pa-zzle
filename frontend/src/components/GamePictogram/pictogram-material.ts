const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

const ACCENT_TONES = [
  "red",
  "orange",
  "gold",
  "green",
  "teal",
  "blue",
  "violet",
  "pink",
] as const;
const RAISED_TONES = ["silver", "silver-dim", ...ACCENT_TONES] as const;
type RaisedTone = (typeof RAISED_TONES)[number];

/** 絵は 100 四方の座標で描く。光は、台紙のピースと同じく左上から当てる。 */
const MATERIAL = {
  litEdge: { x: -0.25, y: -0.42, mix: "#fff 70%" },
  shadedEdge: { x: 0.2, y: 0.42, mix: "#0d161d 42%" },
  shadows: [
    { x: 0.4, y: 1.7, opacity: 0.18 },
    { x: 0.3, y: 1, opacity: 0.28 },
  ],
  sheen: { lit: "#fff 14%", shaded: "#0d161d 13%" },
} as const;

function isRaisedTone(tone: string): tone is RaisedTone {
  return (RAISED_TONES as readonly string[]).includes(tone);
}

function toneColor(tone: string): string {
  return `var(--pictogram-${tone})`;
}

function mixedColor(tone: string, mix: string): string {
  return `color-mix(in oklab, ${toneColor(tone)}, ${mix})`;
}

function paint(shape: SVGElement, color: string): void {
  shape.style.setProperty(
    shape.hasAttribute("stroke-width") ? "stroke" : "fill",
    color,
  );
}

function copyShape(
  shape: SVGElement,
  color: string,
  offset: { x: number; y: number },
): SVGElement {
  const copy = shape.cloneNode(true) as SVGElement;
  copy.removeAttribute("data-tone");
  const ownTransform = shape.getAttribute("transform") ?? "";
  copy.setAttribute(
    "transform",
    `translate(${offset.x} ${offset.y}) ${ownTransform}`.trimEnd(),
  );
  paint(copy, color);
  return copy;
}

function raise(shape: SVGElement, tone: RaisedTone): void {
  const { shadows, shadedEdge, litEdge } = MATERIAL;
  shape.before(
    ...shadows.map(({ x, y, opacity }) =>
      copyShape(shape, `rgb(5 9 12 / ${opacity})`, { x, y }),
    ),
    copyShape(shape, mixedColor(tone, shadedEdge.mix), shadedEdge),
    copyShape(shape, mixedColor(tone, litEdge.mix), litEdge),
  );
}

function createSheen(tone: RaisedTone): SVGElement {
  const gradient = document.createElementNS(SVG_NAMESPACE, "linearGradient");
  gradient.dataset.sheen = tone;
  for (const [name, value] of Object.entries({
    gradientUnits: "userSpaceOnUse",
    x1: "26",
    y1: "8",
    x2: "74",
    y2: "92",
  })) {
    gradient.setAttribute(name, value);
  }
  const { lit, shaded } = MATERIAL.sheen;
  for (const [offset, mix] of [
    ["0", lit],
    ["1", shaded],
  ] as const) {
    const stop = document.createElementNS(SVG_NAMESPACE, "stop");
    stop.setAttribute("offset", offset);
    stop.style.setProperty("stop-color", mixedColor(tone, mix));
    gradient.append(stop);
  }
  return gradient;
}

function composePictogram(svg: string): Element {
  const picture = new DOMParser().parseFromString(
    svg,
    "image/svg+xml",
  ).documentElement;
  const usedTones = new Set<RaisedTone>();
  for (const shape of Array.from(
    picture.querySelectorAll<SVGElement>("[data-tone]"),
  )) {
    const tone = shape.dataset.tone ?? "";
    if (isRaisedTone(tone)) {
      usedTones.add(tone);
      if (shape.dataset.finish !== "flat") raise(shape, tone);
    } else {
      paint(shape, toneColor(tone));
    }
  }
  const sheens = document.createElementNS(SVG_NAMESPACE, "defs");
  sheens.append(...Array.from(usedTones, createSheen));
  picture.prepend(sheens);
  return picture;
}

// 記録の一覧のように同じ絵を多く並べても文字列を読み解き直さないよう、読み解いた SVG を使い回す。
const composedPictograms = new Map<string, Element>();
let nextPictureId = 0;

export function createPictogram(svg: string): Element {
  let composed = composedPictograms.get(svg);
  if (composed === undefined) {
    composed = composePictogram(svg);
    composedPictograms.set(svg, composed);
  }
  const picture = document.importNode(composed, true);
  // 同じ ID の階調が隠れた画面にもあると、そちらが使われて塗りが消えるので、描くたびに別の ID を付ける。
  const idPrefix = `game-pictogram-${nextPictureId++}`;
  for (const sheen of picture.querySelectorAll<SVGElement>("[data-sheen]")) {
    const tone = sheen.dataset.sheen;
    sheen.id = `${idPrefix}-${tone}`;
    for (const shape of picture.querySelectorAll<SVGElement>(
      `[data-tone="${tone}"]`,
    )) {
      paint(shape, `url(#${idPrefix}-${tone})`);
    }
  }
  return picture;
}

export const _private = { RAISED_TONES };
