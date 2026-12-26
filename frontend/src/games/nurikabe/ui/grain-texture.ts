export const GRAIN_TEXTURE_SIZE = 600;

// フィルターの範囲が絵の範囲と違うと、stitchTiles が端の模様をそろえられず、並べたときに継ぎ目が出る。
const sandGrainSvg = `<svg xmlns='http://www.w3.org/2000/svg' width='${GRAIN_TEXTURE_SIZE}' height='${GRAIN_TEXTURE_SIZE}'><filter id='grain' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.2 0 0 0 0 0.15 0 0 0 0 0.1 0 0 0 1.3 -.55'/></filter><rect width='100%' height='100%' filter='url(#grain)'/></svg>`;

/** 継ぎ目なく並べられる、砂の細かな粒の絵。 */
export const sandGrainUrl = `data:image/svg+xml,${encodeURIComponent(sandGrainSvg)}`;
