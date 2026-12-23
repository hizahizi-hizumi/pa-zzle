import { CELL_LENGTH } from "@/games/nurikabe/ui/board/NurikabeBoard/region-outline";

/** マスの半分の長さを割り切る長さにし、隣のマスへ続く棟でも継ぎ目の間をそろえる。 */
const TILE_LENGTH = CELL_LENGTH / 4;
const SEAM_WIDTH = 4;

const ridgeClassNames = {
  calm: {
    edge: "stroke-(--nurikabe-ridge-edge)",
    top: "stroke-(--nurikabe-ridge)",
    seam: "stroke-(--nurikabe-ridge-seam)",
  },
  violating: {
    edge: "stroke-(--nurikabe-shu-wall-rule)",
    top: "stroke-(--nurikabe-shu-ridge)",
    seam: "stroke-(--nurikabe-shu-wall)",
  },
} as const;

type RidgeProps = {
  path: string;
  violating: boolean;
};

export function Ridge({ path, violating }: RidgeProps) {
  const classNames = ridgeClassNames[violating ? "violating" : "calm"];

  return (
    <>
      <path
        d={path}
        strokeWidth={27}
        strokeLinecap="square"
        className={classNames.edge}
      />
      <path
        d={path}
        strokeWidth={18}
        strokeLinecap="square"
        className={classNames.top}
      />
      <path
        d={path}
        strokeWidth={18}
        strokeDasharray={`${SEAM_WIDTH} ${TILE_LENGTH - SEAM_WIDTH}`}
        strokeDashoffset={SEAM_WIDTH / 2 - TILE_LENGTH / 2}
        className={classNames.seam}
      />
    </>
  );
}
