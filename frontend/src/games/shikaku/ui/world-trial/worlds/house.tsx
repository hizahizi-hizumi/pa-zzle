import {
  getBox,
  getGridPath,
  getInnerGridPath,
  hasClue,
  listCells,
  type TrialWorld,
} from "@/games/shikaku/ui/world-trial/trial-world";

const floors = [
  "#e0ad6c",
  "#b9d9e6",
  "#cdbce3",
  "#c9d391",
  "#ece6da",
  "#94cdbf",
];

/** 部屋に1つだけ置く家具。100四方の中に描く。 */
const furniture = [
  <g key="table">
    <circle cx="50" cy="50" r="22" fill="#8c5a2c" />
    <g fill="#b67b41">
      <circle cx="18" cy="50" r="9" />
      <circle cx="82" cy="50" r="9" />
      <circle cx="50" cy="18" r="9" />
      <circle cx="50" cy="82" r="9" />
    </g>
  </g>,
  <g key="tub">
    <rect x="14" y="24" width="72" height="52" rx="22" fill="#ffffff" />
    <rect x="23" y="33" width="54" height="34" rx="15" fill="#6fb4d2" />
  </g>,
  <g key="bed">
    <rect x="20" y="12" width="60" height="78" rx="7" fill="#8a72b4" />
    <rect x="28" y="18" width="44" height="18" rx="6" fill="#ffffff" />
    <rect x="20" y="44" width="60" height="10" fill="#a994cd" />
  </g>,
  <g key="low">
    <rect x="26" y="26" width="48" height="48" rx="4" fill="#7b4b28" />
    <rect x="34" y="34" width="32" height="32" rx="2" fill="#a06a3d" />
  </g>,
  <g key="stove">
    <rect x="16" y="22" width="68" height="56" rx="5" fill="#7d8790" />
    <circle cx="36" cy="50" r="12" fill="#3f474e" />
    <circle cx="64" cy="50" r="12" fill="#3f474e" />
  </g>,
  <g key="plant">
    <circle cx="50" cy="50" r="30" fill="#4f8d5c" />
    <g fill="#79b77e">
      <circle cx="40" cy="38" r="11" />
      <circle cx="62" cy="44" r="11" />
      <circle cx="48" cy="62" r="11" />
    </g>
  </g>,
];

export const houseWorld: TrialWorld = {
  label: "間取り",
  page: { backgroundColor: "#c9d6e2" },
  rim: { backgroundColor: "#f6f3ea" },
  finishRim: {
    borderColor: "#3a4350",
    outline: "2px solid #ffd98a",
    outlineOffset: -10,
  },
  draft: { line: "#ffffff", edge: "#12304f", wash: "#ffffff1f" },
  clue: {
    ground: { fill: "#eaf4ff" },
    piece: { fill: "#1d2a38", halo: "#ffffffcc" },
    violated: { fill: "#ffffff" },
  },
  Defs: () => (
    <>
      <pattern
        id="tw-house-0"
        width="100"
        height="50"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M0 0H100M0 25H100M30 0V25M75 25V50"
          stroke="#b98343"
          strokeWidth="3"
          fill="none"
        />
      </pattern>
      <pattern
        id="tw-house-1"
        width="33.333"
        height="33.333"
        patternUnits="userSpaceOnUse"
      >
        <path d="M0 0H34M0 0V34" stroke="#ffffff" strokeWidth="4" />
      </pattern>
      <pattern
        id="tw-house-2"
        width="25"
        height="25"
        patternUnits="userSpaceOnUse"
      >
        <circle cx="6" cy="6" r="2.6" fill="#a996cb" />
        <circle cx="18" cy="18" r="2.6" fill="#a996cb" />
      </pattern>
      <pattern
        id="tw-house-3"
        width="200"
        height="200"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M0 0H200M0 100H200M0 0V100M100 100V200"
          stroke="#5c7a45"
          strokeWidth="7"
        />
        <path
          d="M0 20H200M0 40H200M0 60H200M0 80H200M0 120H200M0 140H200M0 160H200M0 180H200"
          stroke="#b6c17c"
          strokeWidth="2"
        />
      </pattern>
      <pattern
        id="tw-house-4"
        width="50"
        height="50"
        patternUnits="userSpaceOnUse"
      >
        <rect width="25" height="25" fill="#d8cfbd" />
        <rect x="25" y="25" width="25" height="25" fill="#d8cfbd" />
      </pattern>
      <pattern
        id="tw-house-5"
        width="30"
        height="30"
        patternUnits="userSpaceOnUse"
      >
        <path d="M0 30L30 0" stroke="#7ab8a9" strokeWidth="4" />
      </pattern>
    </>
  ),
  Ground: ({ board: { rows, columns } }) => (
    <>
      <rect width={columns * 100} height={rows * 100} fill="#25527f" />
      <path
        d={getGridPath({ rows, columns }, 25)}
        stroke="#33638f"
        strokeWidth={1.5}
      />
      <path
        d={getGridPath({ rows, columns }, 100)}
        stroke="#86b0d6"
        strokeWidth={4}
      />
    </>
  ),
  Piece: ({ board, rectangle, kind }) => {
    const box = getBox(rectangle, 11);
    const clueCell = listCells(rectangle).find((cell) => hasClue(board, cell));
    const place = listCells(rectangle).reduce((best, cell) =>
      Math.hypot(
        cell.row - (clueCell?.row ?? 0),
        cell.column - (clueCell?.column ?? 0),
      ) >
      Math.hypot(
        best.row - (clueCell?.row ?? 0),
        best.column - (clueCell?.column ?? 0),
      )
        ? cell
        : best,
    );
    const roomy = [0, 1].flatMap((down) =>
      [0, 1].map((right) => ({
        row: rectangle.top + down * (rectangle.height - 2),
        column: rectangle.left + right * (rectangle.width - 2),
      })),
    );
    const roomyPlace =
      rectangle.height >= 2 && rectangle.width >= 2
        ? roomy.find(
            ({ row, column }) =>
              !listCells({ top: row, left: column, height: 2, width: 2 }).some(
                (cell) => hasClue(board, cell),
              ),
          )
        : undefined;
    const furnitureTransform = roomyPlace
      ? `translate(${roomyPlace.column * 100 + 20} ${roomyPlace.row * 100 + 20}) scale(1.6)`
      : `translate(${place.column * 100 + 9} ${place.row * 100 + 9}) scale(.82)`;
    const doorX =
      (rectangle.left + (clueCell ? clueCell.column - rectangle.left : 0)) *
        100 +
      28;
    const doorY = (rectangle.top + rectangle.height) * 100 - 12;
    return (
      <>
        <rect {...getBox(rectangle, -2)} fill="#2c3845" />
        <rect {...getBox(rectangle, 3)} fill="#f8f5ee" />
        <rect {...box} fill={floors[kind]} />
        <rect {...box} fill={`url(#tw-house-${kind})`} />
        <path
          d={`M${box.x} ${box.y + box.height}V${box.y}H${box.x + box.width}`}
          fill="none"
          stroke="#00000026"
          strokeWidth={9}
        />
        <rect x={doorX} y={doorY} width="44" height="12" fill="#b57a44" />
        <g transform={furnitureTransform}>{furniture[kind]}</g>
        <rect
          data-wall=""
          {...getBox(rectangle, 6)}
          fill="none"
          stroke="#ffffff"
          strokeWidth={14}
          pathLength={1}
          strokeDasharray={1}
          opacity={0}
        />
      </>
    );
  },
  Violated: ({ rectangle }) => (
    <>
      <rect {...getBox(rectangle, 4)} fill="#c93226" />
      {listCells(rectangle).map(({ row, column }) => (
        <path
          key={`${row}:${column}`}
          transform={`translate(${column * 100} ${row * 100})`}
          d="M8 40L40 8M8 74L74 8M20 94L94 20M54 94L94 54"
          stroke="#e8786c"
          strokeWidth="5"
          strokeLinecap="round"
        />
      ))}
      <rect
        {...getBox(rectangle, 7)}
        fill="none"
        stroke="#ffd9d3"
        strokeWidth="6"
        strokeDasharray="22 10"
      />
      <path d={getInnerGridPath(rectangle)} stroke="#ffd9d3" strokeWidth="4" />
    </>
  ),
  Finish: ({ board: { rows, columns } }) => (
    <rect
      width={columns * 100}
      height={rows * 100}
      fill="#ffcf6b"
      opacity=".2"
    />
  ),
  enter(element) {
    element.animate(
      [
        { opacity: 0.2, transform: "scale(.97)" },
        { opacity: 1, transform: "scale(1)" },
      ],
      { duration: 240, easing: "ease-out" },
    );
    element.querySelector("[data-wall]")?.animate(
      [
        { strokeDashoffset: 1, opacity: 1 },
        { strokeDashoffset: 0, opacity: 1, offset: 0.75 },
        { strokeDashoffset: 0, opacity: 0 },
      ],
      { duration: 320, easing: "ease-out" },
    );
  },
};
