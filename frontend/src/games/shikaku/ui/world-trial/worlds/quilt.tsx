import {
  getBox,
  getGridPath,
  hasClue,
  listCells,
  sweepIn,
  type TrialWorld,
} from "@/games/shikaku/ui/world-trial/trial-world";

const cloths = [
  "#edbf55",
  "#8fbfe4",
  "#cbb3e6",
  "#a9c86c",
  "#f7f1e4",
  "#5fb7ab",
];
const threads = [
  "#ffffff",
  "#ffffff",
  "#7a5ea8",
  "#ffffff",
  "#3d5a80",
  "#ffffff",
];

export const quiltWorld: TrialWorld = {
  label: "布",
  page: { backgroundColor: "#dcc5a4" },
  rim: { backgroundColor: "#f3ead8" },
  finishRim: {
    borderColor: "#33507a",
    outline: "2px solid #ffffff",
    outlineOffset: -10,
    borderStyle: "solid",
  },
  draft: { line: "#ffffff", edge: "#2f3a52", wash: "#3d5a8033" },
  clue: {
    ground: { fill: "#47526a" },
    piece: { fill: "#24304a", halo: "#fffdf7" },
    violated: { fill: "#ffffff" },
  },
  Defs: () => (
    <>
      <pattern
        id="tw-quilt-linen"
        width="10"
        height="10"
        patternUnits="userSpaceOnUse"
      >
        <path d="M0 2H10M0 7H10" stroke="#e3d7bf" strokeWidth="2" />
        <path d="M3 0V10M8 0V10" stroke="#eee4d0" strokeWidth="1.6" />
      </pattern>
      <pattern
        id="tw-quilt-0"
        width="40"
        height="40"
        patternUnits="userSpaceOnUse"
      >
        <rect width="20" height="40" fill="#d99e2b" opacity=".45" />
        <rect width="40" height="20" fill="#d99e2b" opacity=".45" />
      </pattern>
      <pattern
        id="tw-quilt-1"
        width="24"
        height="24"
        patternUnits="userSpaceOnUse"
      >
        <rect width="9" height="24" fill="#f4f9fd" />
      </pattern>
      <pattern
        id="tw-quilt-2"
        width="50"
        height="50"
        patternUnits="userSpaceOnUse"
      >
        <g fill="#ffffff">
          <circle cx="14" cy="8" r="5" />
          <circle cx="20" cy="14" r="5" />
          <circle cx="14" cy="20" r="5" />
          <circle cx="8" cy="14" r="5" />
          <circle cx="39" cy="33" r="5" />
          <circle cx="45" cy="39" r="5" />
          <circle cx="39" cy="45" r="5" />
          <circle cx="33" cy="39" r="5" />
        </g>
        <g fill="#8d6cc0">
          <circle cx="14" cy="14" r="4" />
          <circle cx="39" cy="39" r="4" />
        </g>
      </pattern>
      <pattern
        id="tw-quilt-3"
        width="50"
        height="50"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M12 0V50M0 12H50"
          stroke="#6f9438"
          strokeWidth="9"
          opacity=".6"
        />
        <path d="M34 0V50M0 34H50" stroke="#f1f8d8" strokeWidth="4" />
      </pattern>
      <pattern
        id="tw-quilt-4"
        width="32"
        height="24"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M0 18L16 4L32 18"
          stroke="#5f7ba6"
          strokeWidth="5"
          fill="none"
        />
      </pattern>
      <pattern
        id="tw-quilt-5"
        width="34"
        height="34"
        patternUnits="userSpaceOnUse"
      >
        <g fill="#e8fbf6">
          <circle cx="8.5" cy="8.5" r="5.5" />
          <circle cx="25.5" cy="25.5" r="5.5" />
        </g>
      </pattern>
    </>
  ),
  Ground: ({ board: { rows, columns } }) => (
    <>
      <rect width={columns * 100} height={rows * 100} fill="#f3ead8" />
      <rect
        width={columns * 100}
        height={rows * 100}
        fill="url(#tw-quilt-linen)"
      />
      <path
        d={getGridPath({ rows, columns }, 100)}
        stroke="#7f9cc4"
        strokeWidth={5}
        strokeDasharray="14 9"
      />
    </>
  ),
  Piece: ({ rectangle, kind }) => {
    const box = getBox(rectangle, 5);
    return (
      <>
        <rect {...getBox(rectangle, -2)} fill="#4a4438" />
        <rect {...box} rx={7} fill={cloths[kind]} />
        <rect {...box} rx={7} fill={`url(#tw-quilt-${kind})`} />
        <rect
          {...getBox(rectangle, 7)}
          rx={6}
          fill="none"
          stroke="#00000030"
          strokeWidth={8}
        />
        <rect
          {...getBox(rectangle, 16)}
          rx={4}
          fill="none"
          stroke={threads[kind]}
          strokeWidth={5}
          strokeDasharray="13 9"
          strokeLinecap="round"
        />
      </>
    );
  },
  Violated: ({ board, rectangle }) => (
    <>
      <rect {...getBox(rectangle, -2)} fill="#4a4438" />
      <rect {...getBox(rectangle, 5)} rx={7} fill="#c93226" />
      <rect
        {...getBox(rectangle, 16)}
        rx={4}
        fill="none"
        stroke="#ffd2cb"
        strokeWidth={5}
        strokeDasharray="5 16"
        strokeLinecap="round"
      />
      {listCells(rectangle)
        .filter((cell) => !hasClue(board, cell))
        .map(({ row, column }) => (
          <g
            key={`${row}:${column}`}
            transform={`translate(${column * 100} ${row * 100})`}
          >
            <path
              d="M22 84L44 72"
              stroke="#f6d7d2"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <circle cx="20" cy="85" r="7" fill="#ffffff" />
          </g>
        ))}
    </>
  ),
  Finish: ({ board: { rows, columns } }) => (
    <g
      fill="none"
      stroke="#ffffff"
      strokeWidth="6"
      strokeDasharray="16 12"
      strokeLinecap="round"
      opacity=".5"
    >
      {Array.from({ length: rows + columns }, (_, index) => index + 0.5)
        .filter((_, index) => index % 2 === 0)
        .map((step) => (
          <path
            key={step}
            d={`M${step * 100} 0L${step * 100 - rows * 100} ${rows * 100}`}
          />
        ))}
    </g>
  ),
  enter: (element, rectangle) => sweepIn(element, rectangle, 260),
};
