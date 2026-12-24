import type { SlidePuzzleBoardSize } from "@/games/slide-puzzle/puzzle/state";

/** 数字に重ならず、完成したときに空く右下のマスも通らないので、円が閉じる。 */
const circleRadiusByBoardSize: Record<SlidePuzzleBoardSize, number> = {
  3: 21,
  4: 30,
  5: 34.4,
};

export function CirclePicture({
  boardSize,
}: {
  boardSize: SlidePuzzleBoardSize;
}) {
  return (
    <>
      <rect width="100" height="100" fill="#fdfcf8" />
      <circle
        cx="50"
        cy="50"
        r={circleRadiusByBoardSize[boardSize]}
        fill="none"
        stroke="#3c74bd"
        strokeWidth="1.6"
      />
    </>
  );
}

/** 輪郭が数字を横切らない所へ置く。 */
const sunByBoardSize: Record<
  SlidePuzzleBoardSize,
  { centerY: number; radius: number }
> = {
  3: { centerY: 66.7, radius: 10 },
  4: { centerY: 75, radius: 11.5 },
  5: { centerY: 70, radius: 14.5 },
};

export function SkyPicture({ boardSize }: { boardSize: SlidePuzzleBoardSize }) {
  const { centerY, radius } = sunByBoardSize[boardSize];
  return (
    <>
      <defs>
        <linearGradient
          id="slide-puzzle-sky"
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="0"
          x2="0"
          y2="100"
        >
          <stop offset="0" stopColor="#7eb0dc" />
          <stop offset=".45" stopColor="#cfe0ea" />
          <stop offset=".7" stopColor="#ffdfba" />
          <stop offset="1" stopColor="#f6a37c" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill="url(#slide-puzzle-sky)" />
      <circle cx="50" cy={centerY} r={radius} fill="#fff6df" />
    </>
  );
}
