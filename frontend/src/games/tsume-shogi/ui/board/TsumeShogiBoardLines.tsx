import {
  TSUME_SHOGI_SQUARE_HEIGHT,
  TSUME_SHOGI_SQUARE_WIDTH,
} from "@/games/tsume-shogi/ui/board/piece-shape";
import { tsumeShogiToneClassNames } from "@/games/tsume-shogi/ui/tsume-shogi-tone";

type TsumeShogiBoardLinesProps = {
  files: number;
  ranks: number;
  /** 切り出した盤の左と下で、線を先まで伸ばす長さ。升の幅・高さに対する比。 */
  extension?: number;
};

const LINE_WIDTH = 5;
const STAR_RADIUS = 17;
const starOffsets = [3, 6] as const;

/** 升の線と星。升の地の上、駒の下に重ねて使う。 */
export function TsumeShogiBoardLines({
  files,
  ranks,
  extension = 0,
}: TsumeShogiBoardLinesProps) {
  const left = -extension * TSUME_SHOGI_SQUARE_WIDTH;
  const right = files * TSUME_SHOGI_SQUARE_WIDTH;
  const bottom = (ranks + extension) * TSUME_SHOGI_SQUARE_HEIGHT;
  const fileLines = Array.from(
    { length: files + 1 },
    (_, index) => `M${index * TSUME_SHOGI_SQUARE_WIDTH} 0V${bottom}`,
  );
  const rankLines = Array.from(
    { length: ranks + 1 },
    (_, index) => `M${left} ${index * TSUME_SHOGI_SQUARE_HEIGHT}H${right}`,
  );
  const stars = starOffsets
    .filter((file) => file < files)
    .flatMap((file) =>
      starOffsets
        .filter((rank) => rank < ranks)
        .map((rank) => ({
          x: (files - file) * TSUME_SHOGI_SQUARE_WIDTH,
          y: rank * TSUME_SHOGI_SQUARE_HEIGHT,
        })),
    );

  return (
    <svg
      viewBox={`${left} 0 ${right - left} ${bottom}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      <path
        d={[...fileLines, ...rankLines].join("")}
        strokeLinecap="square"
        strokeWidth={LINE_WIDTH}
        className={tsumeShogiToneClassNames.boardLine}
      />
      {stars.map(({ x, y }) => (
        <circle
          key={`${x}-${y}`}
          cx={x}
          cy={y}
          r={STAR_RADIUS}
          className={tsumeShogiToneClassNames.boardStar}
        />
      ))}
    </svg>
  );
}
