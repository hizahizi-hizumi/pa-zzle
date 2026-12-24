export type PaintSize = { width: number; height: number };

/** 台の絵の寸法。`bleed` は、盤の外側へはみ出して描ける幅で、`width` と `height` に含む。 */
export type TraySize = PaintSize & {
  columns: number;
  rows: number;
  /** マスの一辺。 */
  unit: number;
  /** 左上のマスの角。 */
  left: number;
  top: number;
  bleed: number;
};

/** `out` に、赤・緑・青・不透明度を 0 から 255 で書く。 */
type Shader = (x: number, y: number, out: number[]) => void;

function hash(x: number, y: number, seed: number): number {
  let value =
    Math.imul(x, 374761393) +
    Math.imul(y, 668265263) +
    Math.imul(seed, 1274126177);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}

export function mix(from: number, to: number, ratio: number): number {
  return from + (to - from) * ratio;
}

export function smoothstep(from: number, to: number, value: number): number {
  const ratio = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return ratio * ratio * (3 - 2 * ratio);
}

/** 0 から 1 のなめらかなむら。 */
export function noise(x: number, y: number, seed: number): number {
  const column = Math.floor(x);
  const row = Math.floor(y);
  const alongX = smoothstep(0, 1, x - column);
  const alongY = smoothstep(0, 1, y - row);
  return mix(
    mix(hash(column, row, seed), hash(column + 1, row, seed), alongX),
    mix(hash(column, row + 1, seed), hash(column + 1, row + 1, seed), alongX),
    alongY,
  );
}

export function layeredNoise(
  x: number,
  y: number,
  seed: number,
  octaves: number,
): number {
  let sum = 0;
  let weight = 0;
  for (let octave = 0; octave < octaves; octave += 1) {
    const amplitude = 0.5 ** octave;
    sum += noise(x * 2 ** octave, y * 2 ** octave, seed + octave) * amplitude;
    weight += amplitude;
  }
  return sum / weight;
}

export function grain(x: number, y: number, seed: number): number {
  return hash(Math.floor(x), Math.floor(y), seed);
}

export function createRandom(seed: number): () => number {
  let count = 0;
  return function next() {
    count += 1;
    return hash(count, seed * 31, seed);
  };
}

export type Rgb = readonly [number, number, number];

export function writeMix(
  out: number[],
  from: Rgb,
  to: Rgb,
  ratio: number,
  light = 1,
): void {
  for (let channel = 0; channel < 3; channel += 1) {
    out[channel] = mix(from[channel] ?? 0, to[channel] ?? 0, ratio) * light;
  }
  out[3] = 255;
}

/** 1画素ずつ塗る。`scale` は、CSS の 1px に置く画素の数。 */
export function shadePixels(
  context: CanvasRenderingContext2D,
  { width, height }: PaintSize,
  scale: number,
  shade: Shader,
): void {
  const pixelWidth = Math.max(1, Math.round(width * scale));
  const pixelHeight = Math.max(1, Math.round(height * scale));
  const layer = document.createElement("canvas");
  layer.width = pixelWidth;
  layer.height = pixelHeight;
  const layerContext = layer.getContext("2d");
  if (layerContext === null) {
    return;
  }
  const image = layerContext.createImageData(pixelWidth, pixelHeight);
  const out = [0, 0, 0, 0];
  for (let row = 0; row < pixelHeight; row += 1) {
    for (let column = 0; column < pixelWidth; column += 1) {
      shade(column / scale, row / scale, out);
      image.data.set(out, (row * pixelWidth + column) * 4);
    }
  }
  layerContext.putImageData(image, 0, 0);
  context.drawImage(layer, 0, 0, width, height);
}

/** 盤のマスに合わせた、台の内側の四角。`grow` だけ外へ広げる。 */
export function traceTray(
  context: CanvasRenderingContext2D,
  { width, height, bleed }: TraySize,
  grow: number,
  radius: number,
): void {
  context.beginPath();
  context.roundRect(
    bleed - grow,
    bleed - grow,
    width - (bleed - grow) * 2,
    height - (bleed - grow) * 2,
    radius,
  );
}

export function traceGridLines(
  context: CanvasRenderingContext2D,
  { columns, rows, unit, left, top }: TraySize,
): void {
  context.beginPath();
  for (let column = 1; column < columns; column += 1) {
    context.moveTo(left + column * unit, top);
    context.lineTo(left + column * unit, top + rows * unit);
  }
  for (let row = 1; row < rows; row += 1) {
    context.moveTo(left, top + row * unit);
    context.lineTo(left + columns * unit, top + row * unit);
  }
}

/** 見出しの帯と下端の帯は一色で塗られるので、地の絵を両端でその色へ溶かす。 */
export function fadeIntoEdges(
  context: CanvasRenderingContext2D,
  { width, height }: PaintSize,
  { top, bottom }: { top: string; bottom: string },
): void {
  const upper = context.createLinearGradient(0, 24, 0, 110);
  upper.addColorStop(0, top);
  upper.addColorStop(1, `${top}00`);
  context.fillStyle = upper;
  context.fillRect(0, 0, width, 110);
  const lower = context.createLinearGradient(0, height - 12, 0, height - 70);
  lower.addColorStop(0, bottom);
  lower.addColorStop(1, `${bottom}00`);
  context.fillStyle = lower;
  context.fillRect(0, height - 70, width, 70);
}
