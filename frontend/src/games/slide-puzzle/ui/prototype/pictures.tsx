import type { SlidePuzzleBoardSize } from "@/games/slide-puzzle/puzzle/state";
import type { PictureWorld } from "@/games/slide-puzzle/ui/prototype/world";

// 1マスを1とする座標で描く。線と色の境目は、数字（各マスの中央）と、完成したときに空く右下のマスを避ける。

type Circle = { x: number; y: number; radius: number };
type BySize<Value> = Record<SlidePuzzleBoardSize, Value>;

const single: BySize<Circle> = {
  3: { x: 1.5, y: 1.5, radius: 0.62 },
  4: { x: 2, y: 2, radius: 1.2 },
  5: { x: 2.5, y: 2.5, radius: 1.725 },
};

const ripples: BySize<{ x: number; y: number; radii: readonly number[] }> = {
  3: { x: 1, y: 1, radii: [0.4, 1.15] },
  4: { x: 1.5, y: 1.5, radii: [0.68, 1.765] },
  5: { x: 1, y: 1, radii: [0.42, 1.83, 3.22] },
};

const bubbles: BySize<readonly Circle[]> = {
  3: [
    { x: 1, y: 1, radius: 0.42 },
    { x: 2, y: 1, radius: 0.24 },
    { x: 1, y: 2, radius: 0.31 },
  ],
  4: [
    { x: 1, y: 1, radius: 0.39 },
    { x: 3, y: 1, radius: 0.27 },
    { x: 2, y: 2, radius: 0.33 },
    { x: 1, y: 3, radius: 0.22 },
    { x: 3, y: 2, radius: 0.38 },
  ],
  5: [
    { x: 1, y: 1, radius: 0.32 },
    { x: 3, y: 1, radius: 0.39 },
    { x: 4, y: 2, radius: 0.25 },
    { x: 2, y: 2, radius: 0.21 },
    { x: 1, y: 3, radius: 0.38 },
    { x: 3, y: 3, radius: 0.35 },
    { x: 2, y: 4, radius: 0.28 },
  ],
};

const turnInset = 0.35;
const waveHeight = 0.25;

/** 行の境目をうねりながら往復する、切れ目のない1本の線。右下の空きの手前で終わる。 */
function createWavePath(boardSize: SlidePuzzleBoardSize): string {
  const lastRow = boardSize - 1;
  let path = "";
  for (let row = lastRow; row >= 1; row -= 1) {
    const runsRight = (lastRow - row) % 2 === 0;
    const endX = row === lastRow ? lastRow - 0.15 : boardSize - turnInset;
    // 波の山と谷で折り返し、折り返しの弧と向きをそろえる。
    const points = Array.from({ length: 61 }, (_, step) => {
      const ratio = step / 60;
      const x = turnInset + (endX - turnInset) * ratio;
      const y =
        row + waveHeight * Math.cos(Math.PI * 3 * ratio) * (runsRight ? 1 : -1);
      return `${x.toFixed(3)} ${y.toFixed(3)}`;
    });
    if (row === lastRow) {
      path = `M${points.toReversed().join("L")}C0 ${row + waveHeight} 0 ${row - 1 - waveHeight} ${turnInset} ${row - 1 - waveHeight}`;
      continue;
    }
    path += `L${runsRight ? points.toReversed().join("L") : points.join("L")}`;
    if (row > 1) {
      const turnX = runsRight ? turnInset : endX;
      const bulgeX = runsRight ? 0 : boardSize;
      path += `C${bulgeX} ${row + waveHeight} ${bulgeX} ${row - 1 - waveHeight} ${turnX} ${row - 1 - waveHeight}`;
    }
  }
  return path;
}

function LinePicture({
  world,
  boardSize,
}: {
  world: PictureWorld;
  boardSize: SlidePuzzleBoardSize;
}) {
  const { x, y, radii } = ripples[boardSize];
  const circles: Partial<Record<PictureWorld, readonly Circle[]>> = {
    circle: [single[boardSize]],
    ripple: radii.map((radius) => ({ x, y, radius })),
    bubbles: bubbles[boardSize],
  };
  return (
    <>
      <rect width={boardSize} height={boardSize} fill="#fffdf8" />
      <g
        fill="none"
        stroke="#3c74bd"
        strokeWidth={boardSize * 0.012}
        strokeLinecap="round"
      >
        {world === "wave" ? <path d={createWavePath(boardSize)} /> : null}
        {circles[world]?.map((circle) => (
          <circle
            key={`${circle.x}-${circle.y}-${circle.radius}`}
            cx={circle.x}
            cy={circle.y}
            r={circle.radius}
          />
        ))}
      </g>
    </>
  );
}

const skyBlue = "#9cc4de";
const paleBlue = "#c8dde6";
const cream = "#f8e6c9";
const peach = "#fbcb9f";
const coral = "#f4a07c";
const sunCoral = "#f0826a";
const sunCream = "#fff6df";

const bandColors: BySize<readonly string[]> = {
  3: [skyBlue, peach, coral],
  4: [skyBlue, paleBlue, peach, coral],
  5: [skyBlue, paleBlue, cream, peach, coral],
};

const bandSun: BySize<Circle> = {
  3: { x: 1.5, y: 1.5, radius: 0.68 },
  4: { x: 2, y: 2, radius: 1.14 },
  5: { x: 2.5, y: 3.5, radius: 0.68 },
};

const seaSun: BySize<Circle> = {
  3: { x: 1.5, y: 2, radius: 0.77 },
  4: { x: 2, y: 3, radius: 1.14 },
  5: { x: 2.5, y: 3, radius: 0.77 },
};

const hillRows: BySize<readonly [far: number, near: number]> = {
  3: [1, 2],
  4: [2, 3],
  5: [3, 4],
};

const sunRings: BySize<{ x: number; y: number; radii: readonly number[] }> = {
  3: { x: 1.5, y: 1.5, radii: [1.72, 0.66] },
  4: { x: 2, y: 2, radii: [2.45, 1.15] },
  5: { x: 2.5, y: 2.5, radii: [1.725, 0.66] },
};

function createHillPath(
  boardSize: number,
  row: number,
  waves: number,
  phase: number,
): string {
  const points = Array.from({ length: 61 }, (_, step) => {
    const x = (boardSize * step) / 60;
    const y =
      row + 0.26 * Math.sin((2 * Math.PI * waves * x) / boardSize + phase);
    return `${x.toFixed(3)} ${y.toFixed(3)}`;
  });
  return `M${points.join("L")}V${boardSize}H0Z`;
}

function Sun({ circle, fill }: { circle: Circle; fill: string }) {
  return <circle cx={circle.x} cy={circle.y} r={circle.radius} fill={fill} />;
}

function BandsPicture({ boardSize }: { boardSize: SlidePuzzleBoardSize }) {
  return (
    <>
      {bandColors[boardSize].map((color, row) => (
        <rect
          key={color}
          y={row}
          width={boardSize}
          height="1.01"
          fill={color}
        />
      ))}
      <Sun circle={bandSun[boardSize]} fill={sunCream} />
    </>
  );
}

function SeaPicture({ boardSize }: { boardSize: SlidePuzzleBoardSize }) {
  const sun = seaSun[boardSize];
  return (
    <>
      <rect width={boardSize} height={boardSize} fill={cream} />
      <Sun circle={sun} fill={sunCoral} />
      <rect
        y={sun.y - 0.005}
        width={boardSize}
        height={boardSize}
        fill="#8dbad3"
      />
    </>
  );
}

function HillsPicture({ boardSize }: { boardSize: SlidePuzzleBoardSize }) {
  const [far, near] = hillRows[boardSize];
  return (
    <>
      <rect width={boardSize} height={boardSize} fill={cream} />
      <Sun
        circle={{
          x: boardSize - 1.5,
          y: far - 0.5,
          radius: far === 1 ? 0.42 : 0.64,
        }}
        fill={sunCoral}
      />
      <path d={createHillPath(boardSize, far, 1, 0.4)} fill="#b9d3cf" />
      <path d={createHillPath(boardSize, near, 1.5, 2.6)} fill="#8bb5b4" />
    </>
  );
}

function RingsPicture({ boardSize }: { boardSize: SlidePuzzleBoardSize }) {
  const { x, y, radii } = sunRings[boardSize];
  const colors = [peach, sunCoral];
  return (
    <>
      <rect width={boardSize} height={boardSize} fill={skyBlue} />
      {radii.map((radius, index) => (
        <Sun
          key={radius}
          circle={{ x, y, radius }}
          fill={colors[index] ?? cream}
        />
      ))}
    </>
  );
}

export function WorldPicture({
  world,
  boardSize,
}: {
  world: PictureWorld;
  boardSize: SlidePuzzleBoardSize;
}) {
  switch (world) {
    case "bands":
      return <BandsPicture boardSize={boardSize} />;
    case "sea":
      return <SeaPicture boardSize={boardSize} />;
    case "hills":
      return <HillsPicture boardSize={boardSize} />;
    case "rings":
      return <RingsPicture boardSize={boardSize} />;
    default:
      return <LinePicture world={world} boardSize={boardSize} />;
  }
}
