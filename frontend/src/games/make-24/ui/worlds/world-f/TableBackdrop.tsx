/** 羅紗の毛羽。明るい粒と暗い粒を同じだけ混ぜ、地の平均の色を上端の単色の帯と揃える。 */
const nap = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n' x='0' y='0' width='100%' height='100%' color-interpolation-filters='sRGB'><feTurbulence type='fractalNoise' baseFrequency='.8 1.1' numOctaves='3' seed='4' stitchTiles='stitch'/><feColorMatrix values='1.5 0 0 0 -.25 1.5 0 0 0 -.25 1.5 0 0 0 -.25 0 0 0 0 1'/></filter><rect width='220' height='220' filter='url(#n)'/></svg>`,
)}")`;

/** 真上から灯りを受けた、緑の羅紗の卓。 */
export function TableBackdrop() {
  return (
    <div className="size-full">
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(105% 42% at 46% 50%, rgb(120 190 160 / 0.12), transparent)",
        }}
      />
      <div
        className="absolute inset-0 opacity-35 mix-blend-soft-light"
        style={{
          backgroundImage: nap,
          backgroundSize: "220px 220px",
          maskImage:
            "linear-gradient(transparent, black 8%, black 92%, transparent)",
        }}
      />
    </div>
  );
}
