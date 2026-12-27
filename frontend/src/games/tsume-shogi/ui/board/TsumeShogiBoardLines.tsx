import {
  TSUME_SHOGI_SQUARE_HEIGHT,
  TSUME_SHOGI_SQUARE_WIDTH,
} from "@/games/tsume-shogi/ui/board/piece-shape";
import { tsumeShogiToneClassNames } from "@/games/tsume-shogi/ui/tsume-shogi-tone";

type TsumeShogiBoardLinesProps = {
  files: number;
  ranks: number;
  /** 切り出した盤の左で、線を先まで伸ばす長さ。升の幅に対する比。 */
  leftExtension?: number;
  /** 切り出した盤の下で、線を先まで伸ばす長さ。升の高さに対する比。 */
  bottomExtension?: number;
};

/** 升の線。升の地の上、駒の下に重ねて使う。 */
export function TsumeShogiBoardLines({
  files,
  ranks,
  leftExtension = 0,
  bottomExtension = 0,
}: TsumeShogiBoardLinesProps) {
  const left = -leftExtension * TSUME_SHOGI_SQUARE_WIDTH;
  const right = files * TSUME_SHOGI_SQUARE_WIDTH;
  const bottom = (ranks + bottomExtension) * TSUME_SHOGI_SQUARE_HEIGHT;
  const fileLines = Array.from(
    { length: files + 1 },
    (_, index) => `M${index * TSUME_SHOGI_SQUARE_WIDTH} 0V${bottom}`,
  );
  const rankLines = Array.from(
    { length: ranks + 1 },
    (_, index) => `M${left} ${index * TSUME_SHOGI_SQUARE_HEIGHT}H${right}`,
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
        className={tsumeShogiToneClassNames.boardLine}
      />
    </svg>
  );
}
