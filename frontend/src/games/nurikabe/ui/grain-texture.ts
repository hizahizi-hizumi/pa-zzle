type GrainTexture = {
  /** 0〜1 の赤・緑・青。 */
  color: readonly [red: number, green: number, blue: number];
  frequency: number;
};

export const GRAIN_TEXTURE_SIZE = 600;

/** 継ぎ目なく並べられる、砂や苔の細かな粒の絵。 */
export function createGrainTextureUrl({
  color,
  frequency,
}: GrainTexture): string {
  const [red, green, blue] = color;
  // フィルターの範囲が絵の範囲と違うと、stitchTiles が端の模様をそろえられず、並べたときに継ぎ目が出る。
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${GRAIN_TEXTURE_SIZE}' height='${GRAIN_TEXTURE_SIZE}'><filter id='grain' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='${frequency}' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${red} 0 0 0 0 ${green} 0 0 0 0 ${blue} 0 0 0 1.3 -.55'/></filter><rect width='100%' height='100%' filter='url(#grain)'/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
