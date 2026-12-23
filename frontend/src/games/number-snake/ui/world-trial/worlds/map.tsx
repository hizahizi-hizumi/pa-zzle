import type {
  TrialCell,
  TrialFigureProps,
  TrialWorld,
} from "@/games/number-snake/ui/world-trial/trial-world";

/** 古い地図。続いた宿と宿の間に道が引かれ、その土地に色が入る。 */
const ink = "#4a321d";
const paper = "#f3e7c9";
const vermilion = "#c2321c";
const seaBlue = "#12608f";
const serif = 'ui-serif, "New York", "Times New Roman", serif';

const WALK_MS = 1600;
const WALK_START_MS = 160;

/** 手で引いたような揺れを、場所から決める。 */
function wobble(a: number, b: number, c = 0): number {
  const value = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453;
  return value - Math.floor(value);
}

/** 色が入る1マス分のにじみ。隣のにじみと必ず重なる大きさにする。 */
function washPath(
  { row, column, x, y }: Omit<TrialCell, "number">,
  side: number,
): string {
  /** 盤の端のマスは、図郭まで色を入れる。 */
  const toEdge = (value: number) =>
    value < 30 ? -60 : value > side - 30 ? side + 60 : value;
  const points = Array.from({ length: 12 }, (_, index) => {
    const angle = (index / 12) * Math.PI * 2;
    const square =
      1 / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
    const reach = 54 * Math.min(square, 1.24) + wobble(row, column, index) * 7;
    return [
      toEdge(x + Math.cos(angle) * reach),
      toEdge(y + Math.sin(angle) * reach),
    ] as const;
  });
  const middle = (index: number) => {
    const [ax, ay] = points[index % 12] ?? [x, y];
    const [bx, by] = points[(index + 1) % 12] ?? [x, y];
    return `${((ax + bx) / 2).toFixed(1)} ${((ay + by) / 2).toFixed(1)}`;
  };
  return `M${middle(11)}${points
    .map(
      ([px, py], index) =>
        `Q${px.toFixed(1)} ${py.toFixed(1)} ${middle(index)}`,
    )
    .join("")}Z`;
}

/** 紙の、手で漉いたような縁。 */
function paperPath(side: number, out: number): string {
  const steps = 22;
  const edge = (index: number, part: number) =>
    out * (0.86 + wobble(index, part, 5) * 0.22);
  const along = (index: number) => -out + ((side + out * 2) * index) / steps;
  const points: string[] = [];
  for (let i = 0; i < steps; i += 1) points.push(`${along(i)} ${-edge(i, 1)}`);
  for (let i = 0; i < steps; i += 1)
    points.push(`${side + edge(i, 2)} ${along(i)}`);
  for (let i = steps; i > 0; i -= 1)
    points.push(`${along(i)} ${side + edge(i, 3)}`);
  for (let i = steps; i > 0; i -= 1) points.push(`${-edge(i, 4)} ${along(i)}`);
  return `M${points.join("L")}Z`;
}

type Terrain = "mountain" | "forest" | "field" | "hill";

/** 800 の地図の上の場所から、土地の種類を決める。 */
function terrainAt(x: number, y: number): Terrain {
  if (y < 330 - x * 0.18 && x < 560) return "mountain";
  if (x > 500 && y < 500) return "forest";
  if (y > 560 && x > 250) return "field";
  if (x < 250 && y > 430) return "forest";
  return "hill";
}

const styles = `
.map-stamp { animation: map-stamp 240ms cubic-bezier(.2,.8,.3,1) both; transform-box: fill-box; transform-origin: center; }
.map-bleed { animation: map-bleed 290ms cubic-bezier(.2,.7,.3,1) both; transform-box: fill-box; transform-origin: center; }
.map-road { stroke-dasharray: 1; animation: map-draw 220ms ease-out both; }
.map-sketch { animation: map-fade 280ms ease-out both; }
.map-walked { stroke-dasharray: 1; animation: map-draw var(--map-step) linear var(--map-at) both; }
.map-deepen { animation: map-bleed 420ms ease-out var(--map-at) both; transform-box: fill-box; transform-origin: center; }
.map-hop { animation: map-hop 300ms ease-out var(--map-at) both; }
.map-traveller { animation: map-travel ${WALK_MS}ms linear ${WALK_START_MS}ms both, map-leave 180ms ease-in ${WALK_START_MS + WALK_MS + 60}ms both; }
@keyframes map-stamp { from { transform: scale(1.32); opacity: 0; } 55% { opacity: 1; } to { transform: none; } }
@keyframes map-bleed { from { transform: scale(.2); } to { transform: none; } }
@keyframes map-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes map-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes map-leave { to { opacity: 0; } }
@keyframes map-hop { 40% { transform: translateY(-7px); } }
@media (prefers-reduced-motion: reduce) {
  .map-stamp, .map-bleed, .map-road, .map-sketch, .map-walked, .map-deepen, .map-hop { animation: none; }
  .map-traveller { display: none; }
}`;

/** 800 の地図の色分け。山・森・畑は、それぞれ奥を1段濃くする。 */
const lands = [
  ["#cdd29a", "M-30-30H830V830H-30Z"],
  [
    "#ccb796",
    "M-30-30H600C590 60 520 90 500 170S400 260 330 290 180 300 120 360 20 380-30 400Z",
  ],
  [
    "#ab998c",
    "M-30-30H430C410 40 340 60 310 130S180 190 120 240 10 250-30 280Z",
  ],
  [
    "#9db47c",
    "M620-30H830V470C760 520 700 470 640 500S510 470 530 400 600 330 570 250 560 60 620-30Z",
  ],
  ["#86a26c", "M700-30H830V330C770 350 720 300 700 250S640 120 700-30Z"],
  [
    "#9db47c",
    "M-30 480C60 450 130 480 170 540S230 700 180 760 160 810 170 830H-30Z",
  ],
  [
    "#e2c878",
    "M300 830C280 760 330 700 400 670S560 600 640 600 790 570 830 590V830Z",
  ],
  ["#d8b661", "M470 830C480 770 560 730 640 720S780 690 830 700V830Z"],
];
const river =
  "M330-30C350 70 460 130 440 220S330 330 370 410 520 470 480 560 300 610 270 690 300 780 270 840";
const lake =
  "M340 380C390 350 470 380 490 440S450 530 400 510 300 420 340 380Z";

function Landscape() {
  return (
    <>
      {lands.map(([fill, d]) => (
        <path key={d} fill={fill} d={d} />
      ))}
      <g stroke="#5f8f98" fill="none">
        <path d={river} strokeWidth={36} />
        <path d={lake} strokeWidth={7} />
        <path d={river} strokeWidth={29} stroke="#8dbcc0" />
        <path d={lake} stroke="none" fill="#8dbcc0" />
      </g>
    </>
  );
}

function Symbols() {
  return (
    <>
      <symbol id="map-mountain" viewBox="-40 -40 80 80" overflow="visible">
        <path
          d="M-32 20L-12-14-2 0 10-22 34 20Z"
          fill="#efe0bd"
          stroke={ink}
          strokeWidth={3}
          strokeLinejoin="round"
        />
        <path d="M10-22L34 20H12L6 2ZM-12-14L-2 0-6 20H-14Z" fill="#77655c" />
      </symbol>
      <symbol id="map-forest" viewBox="-40 -40 80 80" overflow="visible">
        {[
          [-15, 2],
          [15, 0],
          [0, 14],
        ].map(([x = 0, y = 0]) => (
          <g key={x} transform={`translate(${x} ${y})`}>
            <path d="M0 4V11" stroke={ink} strokeWidth={3.4} />
            <path
              d="M0-22L12 5H-12Z"
              fill="#5d7f4d"
              stroke={ink}
              strokeWidth={2.6}
              strokeLinejoin="round"
            />
            <path d="M0-20L10 4H2Z" fill="#3f5f3a" />
          </g>
        ))}
      </symbol>
      <symbol id="map-field" viewBox="-40 -40 80 80" overflow="visible">
        <path
          d="M-26 0L-4-15 26-4 4 15Z"
          fill="#efdc96"
          stroke={ink}
          strokeWidth={2.6}
          strokeLinejoin="round"
        />
        <path
          d="M-19-4.500L11 11M-12-9.500L18 5M-4-15L4 15"
          stroke="#9a7a34"
          strokeWidth={2.4}
          fill="none"
        />
      </symbol>
      <symbol id="map-hill" viewBox="-40 -40 80 80" overflow="visible">
        <path
          d="M-6 14C0-14 20-16 33 14Z"
          fill="#b9c07e"
          stroke={ink}
          strokeWidth={2.8}
          strokeLinejoin="round"
        />
        <path d="M16-8C25-6 29 3 32 13H19C21 5 20-2 16-8Z" fill="#8b9a58" />
        <path
          d="M-33 17C-26-10-6-12 8 17Z"
          fill="#c8cc8e"
          stroke={ink}
          strokeWidth={2.8}
          strokeLinejoin="round"
        />
        <path d="M-10-4C-2-1 4 8 6 16H-7C-5 8-6 2-10-4Z" fill="#98a563" />
      </symbol>
    </>
  );
}

/** 道は、下の道や土地から切り離す紙色の縁・墨の線・道の面の順に重ねる。 */
const roadLayers = [
  [paper, 33],
  [ink, 26],
  ["#fff3d2", 18],
] as const;

type MarkerProps = Pick<TrialCell, "number" | "given" | "separated" | "ringed">;

/** 見えている数字は宿場の家、置いた数字は旅人が押した丸い印。 */
function Marker({ number, given, separated, ringed }: MarkerProps) {
  const label = (color: string, y: number) => (
    <text
      y={y}
      dy="0.34em"
      fill={color}
      fontFamily={serif}
      fontSize={47}
      fontWeight={700}
      letterSpacing={-1.5}
      textAnchor="middle"
    >
      {number}
    </text>
  );
  return (
    <>
      {ringed && (
        <g fill="none">
          <circle r={45} stroke={paper} strokeWidth={11} />
          <circle r={45} stroke={seaBlue} strokeWidth={6} />
        </g>
      )}
      {given ? (
        <>
          <path
            d="M0-44L43-14 39-8H35V36H-35V-8H-39L-43-14Z"
            fill={separated ? vermilion : "#3a291d"}
            stroke={paper}
            strokeWidth={7}
            strokeLinejoin="round"
            paintOrder="stroke"
          />
          <path
            d="M0-44L43-14 39-8H-39L-43-14Z"
            fill={separated ? "#9c2413" : "#7a5233"}
          />
          <path
            d="M0-38V-10M-14-29V-10M14-29V-10M-27-20V-10M27-20V-10"
            stroke={separated ? "#c2492f" : "#94694372"}
            strokeWidth={2.4}
          />
          <path d="M-37-8H37" stroke={paper} strokeWidth={2.6} />
          {label("#fff6df", 14)}
        </>
      ) : (
        <>
          <circle r={36} fill={paper} />
          <circle
            r={33}
            fill="#fffaf0"
            stroke={separated ? vermilion : ink}
            strokeWidth={separated ? 7 : 3.4}
          />
          {label(separated ? vermilion : "#2e1d10", 0)}
        </>
      )}
    </>
  );
}

function Figure({
  size,
  cells,
  emptyCells,
  links,
  strandLengthByNumber,
  placedNow,
  linkedNow,
  completed,
  clearing,
}: TrialFigureProps) {
  const side = size * 100;
  /** 画面の1px ほど。紙の縁や図郭は、盤のマスの数によらず同じ太さにする。 */
  const px = side / 360;
  const last = size * size;
  const stepMs = WALK_MS / (last - 1);
  const at = (number: number) =>
    ({
      "--map-at": `${Math.round(WALK_START_MS + (number - 1) * stepMs)}ms`,
      "--map-step": `${Math.ceil(stepMs)}ms`,
    }) as React.CSSProperties;
  const connected = links.filter(({ state }) => state === "connected");
  const connectedNumbers = new Set(connected.map(({ number }) => number));
  const visited = [...cells.values()].filter(
    ({ number }) => (strandLengthByNumber.get(number) ?? 1) > 1,
  );
  const isNewlyVisited = (number: number) =>
    ![number - 1, number].some(
      (link) => connectedNumbers.has(link) && !linkedNow.has(link),
    );
  const visitedPlaces = new Map(
    visited.map((cell) => [`${cell.row}:${cell.column}`, cell]),
  );
  /** 斜めの道が通る角。山や木の絵が道の下から切れ端で出ないよう、描かない。 */
  const roadCorners = new Set(
    connected.flatMap(({ number }) => {
      const from = cells.get(number);
      const to = cells.get(number + 1);
      return from && to && from.row !== to.row && from.column !== to.column
        ? [`${Math.max(from.row, to.row)}:${Math.max(from.column, to.column)}`]
        : [];
    }),
  );
  const washes = visited.map((cell) => {
    const { row, column, x, y } = cell;
    /** 4マスとも訪れた角に、にじみの丸みで残る穴をふさぐ。 */
    const cornerInside = [
      [row - 1, column - 1],
      [row - 1, column],
      [row, column - 1],
    ].every((place) => visitedPlaces.has(place.join(":")));
    return {
      number: cell.number,
      d:
        washPath(cell, side) +
        (cornerInside ? `M${x - 80} ${y - 80}h60v60h-60Z` : ""),
      className: isNewlyVisited(cell.number) ? "map-bleed" : undefined,
    };
  });
  const area = {
    maskUnits: "userSpaceOnUse",
    x: 0,
    y: 0,
    width: side,
    height: side,
  } as const;
  const neatline = {
    x: -5 * px,
    y: -5 * px,
    width: side + 10 * px,
    height: side + 10 * px,
    fill: "none",
  };
  const travel = [...cells.values()]
    .sort((a, b) => a.number - b.number)
    .map(
      ({ number, x, y }) =>
        `${(((number - 1) / (last - 1)) * 100).toFixed(2)}% { transform: translate(${x}px, ${y}px); }`,
    )
    .join("");

  return (
    <g>
      <style>
        {styles + (clearing ? `@keyframes map-travel { ${travel} }` : "")}
      </style>
      <defs>
        <Symbols />
        <g id="map-land" transform={`scale(${size / 8})`}>
          <Landscape />
        </g>
        <clipPath id="map-neatline">
          <rect width={side} height={side} />
        </clipPath>
        <mask id="map-visited" {...area}>
          {washes.map(({ number, d, className }) => (
            <path key={number} d={d} fill="#fff" className={className} />
          ))}
        </mask>
        {completed && (
          <mask id="map-finished" {...area}>
            {washes.map(({ number, d }) => (
              <path
                key={number}
                d={d}
                fill="#fff"
                className={clearing ? "map-deepen" : undefined}
                style={at(number)}
              />
            ))}
          </mask>
        )}
      </defs>

      <path
        d={paperPath(side, 10 * px)}
        fill="#5d4a2c"
        opacity={0.28}
        transform={`translate(0 ${2.5 * px})`}
      />
      <path
        d={paperPath(side, 10 * px)}
        fill={paper}
        stroke="#c9b282"
        strokeWidth={px}
      />
      <rect {...neatline} stroke={ink} strokeWidth={3.4 * px} />
      <rect
        {...neatline}
        stroke={paper}
        strokeWidth={1.8 * px}
        strokeDasharray={(side + 10 * px) / 16}
      />

      <g
        stroke="#b79d6c"
        strokeWidth={0.8 * px}
        strokeDasharray={`${2.5 * px} ${3 * px}`}
      >
        {Array.from({ length: size - 1 }, (_, index) => (index + 1) * 100).map(
          (line) => (
            <path key={line} d={`M${line} 0V${side}M0 ${line}H${side}`} />
          ),
        )}
      </g>
      {emptyCells.map(({ row, column, x, y }) => (
        <path
          key={`${row}:${column}`}
          d={`M${x - 9} ${y}H${x + 9}M${x} ${y - 9}V${y + 9}`}
          stroke="#a68b58"
          strokeWidth={3}
          strokeLinecap="round"
        />
      ))}

      <g clipPath="url(#map-neatline)">
        {washes.map(({ number, d, className }) => (
          <path
            key={number}
            d={d}
            fill="none"
            stroke="#8b7144"
            strokeWidth={7}
            className={className}
          />
        ))}
      </g>
      <g mask="url(#map-visited)">
        <rect width={side} height={side} fill={paper} />
        <use href="#map-land" opacity={0.62} />
      </g>
      {completed && (
        <g mask="url(#map-finished)">
          <use href="#map-land" />
        </g>
      )}

      {Array.from({ length: (size + 1) * (size + 1) }, (_, index) => {
        const row = Math.floor(index / (size + 1));
        const column = index % (size + 1);
        const owner = visitedPlaces.get(`${row}:${column}`);
        if (
          !owner ||
          row === 0 ||
          column === 0 ||
          roadCorners.has(`${row}:${column}`)
        )
          return null;
        const terrain = terrainAt((column * 800) / size, (row * 800) / size);
        return (
          <use
            key={`${row}:${column}`}
            href={`#map-${terrain}`}
            x={column * 100 - 33}
            y={row * 100 - 35}
            width={66}
            height={66}
            className={isNewlyVisited(owner.number) ? "map-sketch" : undefined}
          />
        );
      })}

      {connected.map(({ number }) => {
        const from = cells.get(number);
        const to = cells.get(number + 1);
        if (!from || !to) return null;
        const drawn = linkedNow.has(number);
        // 置いた方へ向かって道を引く。
        const [start, end] =
          placedNow.has(number) && !placedNow.has(number + 1)
            ? [to, from]
            : [from, to];
        const line = `M${start.x} ${start.y}L${end.x} ${end.y}`;
        const className = drawn && !completed ? "map-road" : undefined;
        return (
          <g key={number} fill="none">
            {roadLayers.map(([stroke, strokeWidth]) => (
              <path
                key={stroke}
                d={line}
                pathLength={1}
                className={className}
                stroke={stroke}
                strokeWidth={strokeWidth}
              />
            ))}
            {completed && (
              <path
                d={`M${from.x} ${from.y}L${to.x} ${to.y}`}
                pathLength={1}
                className={clearing ? "map-walked" : undefined}
                style={at(number)}
                stroke="#e9a52f"
                strokeWidth={18}
              />
            )}
          </g>
        );
      })}

      {[...cells.values()].map((cell) => (
        <g key={cell.number} transform={`translate(${cell.x} ${cell.y})`}>
          <g
            className={clearing ? "map-hop" : undefined}
            style={clearing ? at(cell.number) : undefined}
          >
            <g className={placedNow.has(cell.number) ? "map-stamp" : undefined}>
              <Marker {...cell} />
            </g>
          </g>
        </g>
      ))}

      {clearing && (
        <g className="map-traveller">
          <g
            stroke={paper}
            strokeWidth={7}
            strokeLinejoin="round"
            strokeLinecap="round"
            paintOrder="stroke"
          >
            <path d="M23-44V16" fill="none" strokeWidth={11} />
            <path d="M-12-8L-15 17H-6L-1 0 5 17H14L12-8Z" fill={ink} />
            <path d="M-13-38H13L19 0H-19Z" fill={seaBlue} />
            <path d="M0-66L31-37Q0-26-31-37Z" fill="#e2bd72" />
          </g>
          <path
            d="M23-44V16"
            stroke={ink}
            strokeWidth={4.5}
            strokeLinecap="round"
          />
          <path
            d="M0-66L31-37Q0-26-31-37Z"
            fill="none"
            stroke={ink}
            strokeWidth={3}
            strokeLinejoin="round"
          />
          <path d="M0-64L-9-33M0-64L10-33" stroke="#a87c35" strokeWidth={2.4} />
        </g>
      )}
    </g>
  );
}

function Page() {
  return (
    <div className="size-full bg-[#c7d5d2]">
      <svg aria-hidden="true" className="size-full">
        <defs>
          <pattern
            id="map-sea"
            width={64}
            height={44}
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M6 12Q11 7 16 12T26 12M38 34Q43 29 48 34T58 34"
              fill="none"
              stroke="#7fa09f"
              strokeWidth={1.2}
              strokeLinecap="round"
              opacity={0.3}
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#map-sea)" />
      </svg>
    </div>
  );
}

export const world: TrialWorld = {
  id: "map",
  label: "旅の地図",
  Page,
  boardStyle: {
    backgroundColor: "transparent",
    boxShadow: "none",
    borderRadius: 0,
  },
  Figure,
  padStyle: {
    backgroundColor: paper,
    borderRadius: "0.375rem",
    boxShadow: `0 2px 4px rgb(60 48 24 / 0.3), inset 0 0 0 3px ${paper}, inset 0 0 0 4px #a68b58`,
  },
  Piece: ({ number, selected }) => (
    <g transform="translate(50 50)">
      <Marker
        number={number}
        given={false}
        separated={false}
        ringed={selected}
      />
    </g>
  ),
  clearMs: 2200,
};
