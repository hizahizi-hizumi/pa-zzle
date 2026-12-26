import { vary } from "@/games/loop-puzzle/ui/board/vary";

/** 束の大きさを 1 とした、葉1枚の根元の位置・高さ・先の傾き。 */
type GrassBlade = { root: number; height: number; lean: number };

const BLADE_HALF_WIDTH = 0.095;

const tuftBlades = {
  sparse: [
    { root: 0, height: 1, lean: 0.03 },
    { root: -0.2, height: 0.72, lean: -0.3 },
    { root: 0.2, height: 0.62, lean: 0.3 },
  ],
  small: [
    { root: -0.1, height: 0.95, lean: -0.1 },
    { root: 0.12, height: 0.7, lean: 0.28 },
  ],
  thick: [
    { root: 0, height: 1, lean: 0.08 },
    { root: -0.18, height: 0.8, lean: -0.22 },
    { root: 0.19, height: 0.78, lean: 0.3 },
    { root: -0.36, height: 0.46, lean: -0.42 },
    { root: 0.37, height: 0.42, lean: 0.44 },
  ],
} as const satisfies Record<string, readonly GrassBlade[]>;

type TuftShape = keyof typeof tuftBlades;

/** 根元の中央を原点に、高さを 1 とした草の束。左右の向きを変えても、葉の太りは裏返さない。 */
function createTuftPath(shape: TuftShape, direction: 1 | -1): string {
  return tuftBlades[shape]
    .map(function createBladePath({ height, ...blade }) {
      const root = blade.root * direction;
      const lean = blade.lean * direction;
      const width = BLADE_HALF_WIDTH;
      const left = `Q${root - width * 0.6 + lean * 0.25} ${-height * 0.6} ${root + lean} ${-height}`;
      const right = `Q${root + width * 0.9 + lean * 0.35} ${-height * 0.5} ${root + width} 0`;
      return `M${root - width} 0${left}${right}Z`;
    })
    .join("");
}

type GrassTuft = {
  path: string;
  /** マスの中央から見た、根元の位置。 */
  x: number;
  y: number;
  size: number;
};

/** 1つのマスに生やす草の束。マスごとに、株の数・形・大きさ・向き・場所を変える。 */
export function placeGrassTufts(cell: number): readonly GrassTuft[] {
  const direction = vary(cell, 1) < 0.5 ? 1 : -1;
  const hasSmallTuft = vary(cell, 7) < 0.55;
  const mainTuft: GrassTuft = {
    path: createTuftPath(vary(cell, 5) < 0.5 ? "thick" : "sparse", direction),
    x: -direction * (hasSmallTuft ? 0.12 : 0.01 + 0.07 * vary(cell, 2)),
    y: 0.02 + 0.14 * vary(cell, 3),
    size: 0.225 + 0.045 * vary(cell, 4),
  };
  if (!hasSmallTuft) {
    return [mainTuft];
  }
  return [
    mainTuft,
    {
      path: createTuftPath("small", direction),
      x: direction * (0.17 + 0.05 * vary(cell, 8)),
      y: 0.18 - 0.26 * vary(cell, 6),
      size: 0.19,
    },
  ];
}
