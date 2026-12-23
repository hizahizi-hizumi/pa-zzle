import {
  type ChalkColor,
  chalkColors,
} from "@/games/make-24/ui/worlds/world-c/palette";

const TILE_PX = 256;

/** 同じ絵がいつも出るよう、種から決まる乱数を使う。 */
export function createSeededRandom(seed: number): () => number {
  let state = (seed * 2654435761) >>> 0 || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** 端がつながる、`cell` ピクセルの粗さのむら。 */
function createNoise(
  cell: number,
  seed: number,
): (x: number, y: number) => number {
  const random = createSeededRandom(seed);
  const size = TILE_PX / cell;
  const grid = Float32Array.from({ length: size * size }, random);
  return (x, y) => {
    const left = Math.floor(x / cell);
    const top = Math.floor(y / cell);
    const horizontal = x / cell - left;
    const vertical = y / cell - top;
    const at = (column: number, row: number) =>
      grid[(row % size) * size + (column % size)] ?? 0;
    const upper =
      at(left, top) * (1 - horizontal) + at(left + 1, top) * horizontal;
    const lower =
      at(left, top + 1) * (1 - horizontal) + at(left + 1, top + 1) * horizontal;
    return upper * (1 - vertical) + lower * vertical;
  };
}

/** 板のざらつきに粉が乗った跡。毎回フィルターを掛けず、1枚の絵を線の塗りに使い回す。 */
function createGrainTile(color: string, coverage: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = TILE_PX;
  canvas.height = TILE_PX;
  const context = canvas.getContext("2d");
  if (!context) {
    return "";
  }
  const image = context.createImageData(TILE_PX, TILE_PX);
  const fine = createNoise(1, 11);
  const middle = createNoise(2, 23);
  const coarse = createNoise(8, 37);
  const channels = [1, 3, 5].map((start) =>
    Number.parseInt(color.slice(start, start + 2), 16),
  );
  for (let y = 0; y < TILE_PX; y += 1) {
    for (let x = 0; x < TILE_PX; x += 1) {
      const grain =
        fine(x, y) * 0.35 + middle(x, y) * 0.45 + coarse(x, y) * 0.2;
      // 粒の値は 0.5 の周りに集まるので、広げてから覆う割合と比べる。
      const height = 0.5 + (grain - 0.5) * 1.9;
      const alpha = Math.min(1, Math.max(0, (coverage - height) * 5 + 0.5));
      const offset = (y * TILE_PX + x) * 4;
      image.data[offset] = channels[0] ?? 255;
      image.data[offset + 1] = channels[1] ?? 255;
      image.data[offset + 2] = channels[2] ?? 255;
      image.data[offset + 3] = alpha * 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

const tiles = new Map<string, string>();

export function getGrainTile(color: ChalkColor, coverage: number): string {
  const key = `${color}-${coverage}`;
  const tile = tiles.get(key) ?? createGrainTile(chalkColors[color], coverage);
  tiles.set(key, tile);
  return tile;
}
