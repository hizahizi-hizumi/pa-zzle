import {
  getBox,
  hasClue,
  listCells,
  type TrialWorld,
} from "@/games/shikaku/ui/world-trial/trial-world";

const liners = [
  "#8fae5a",
  "#b9d3e2",
  "#efe2c8",
  "#f1e3b4",
  "#6d8f4e",
  "#a8d5cb",
];

/** 1マスに1つずつ入る料理。100四方の中に描く。 */
const dishes = [
  <g key="egg">
    <rect x="16" y="22" width="68" height="56" rx="13" fill="#e0a52d" />
    <rect x="16" y="20" width="68" height="52" rx="13" fill="#f9cf55" />
    <path
      d="M66 34H36q-9 0-9 11t10 12h22q7 0 7-6t-6-6H42"
      fill="none"
      stroke="#dd9f28"
      strokeWidth="5"
      strokeLinecap="round"
    />
  </g>,
  <g key="lotus">
    <circle cx="50" cy="51" r="34" fill="#c9ab7c" />
    <circle cx="50" cy="49" r="33" fill="#f6ead0" />
    <g fill="#8f7a5c">
      <circle cx="50" cy="29" r="6" />
      <circle cx="67" cy="39" r="6" />
      <circle cx="67" cy="59" r="6" />
      <circle cx="50" cy="69" r="6" />
      <circle cx="33" cy="59" r="6" />
      <circle cx="33" cy="39" r="6" />
    </g>
  </g>,
  <g key="aubergine">
    <ellipse cx="50" cy="54" rx="30" ry="33" fill="#5d3f8c" />
    <ellipse cx="42" cy="46" rx="9" ry="15" fill="#9076c0" />
    <path d="M32 26q18-14 36 0l-9 8-9-6-9 6Z" fill="#6f9a4a" />
  </g>,
  <g key="beans">
    <path d="M14 62Q22 34 50 34T86 40Q82 72 50 70T14 62Z" fill="#5c8f34" />
    <g fill="#9bcc62">
      <circle cx="32" cy="54" r="10" />
      <circle cx="51" cy="51" r="11" />
      <circle cx="70" cy="51" r="9" />
    </g>
  </g>,
  <g key="rice">
    <path
      d="M50 15Q57 15 63 26L84 66Q90 82 74 83H26Q10 82 16 66L37 26Q43 15 50 15Z"
      fill="#ffffff"
    />
    <rect x="35" y="56" width="30" height="27" rx="3" fill="#2f3b34" />
  </g>,
  <g key="pumpkin">
    <path d="M14 40Q50 10 86 40L74 74Q50 88 26 74Z" fill="#f29a38" />
    <path d="M14 40Q50 10 86 40L82 48Q50 22 18 48Z" fill="#3f7a4a" />
  </g>,
];

const WOOD = "#e4c48c";

export const jubakoWorld: TrialWorld = {
  label: "重箱",
  page: { backgroundColor: "#cfd3a4" },
  rim: { backgroundColor: "#1d1211" },
  finishRim: {
    borderColor: "#2b1a18 #1d1211 #120a0a #241614",
    outline: "2px solid #e2b85a",
    outlineOffset: -10,
  },
  draft: { line: "#ffffff", edge: "#6b4a20", wash: "#ffffff1f" },
  clue: {
    ground: { fill: "#f3dfb4" },
    piece: { fill: "#23160f", halo: "#fffaf0" },
    violated: { fill: "#ffffff" },
  },
  Defs: () => null,
  Ground: ({ board: { rows, columns } }) => (
    <>
      <rect width={columns * 100} height={rows * 100} fill="#100909" />
      {listCells({ top: 0, left: 0, height: rows, width: columns }).map(
        ({ row, column }) => (
          <rect
            key={`${row}:${column}`}
            x={column * 100 + 3}
            y={row * 100 + 3}
            width="94"
            height="94"
            rx="7"
            fill="#4c312b"
          />
        ),
      )}
    </>
  ),
  Piece: ({ board, rectangle, kind }) => (
    <>
      <rect {...getBox(rectangle, -2)} fill="#9c753c" />
      <rect {...getBox(rectangle, 2)} fill={WOOD} />
      <rect {...getBox(rectangle, 10)} rx={4} fill={liners[kind]} />
      {listCells(rectangle).map(({ row, column }) => (
        <g
          key={`${row}:${column}`}
          transform={`translate(${column * 100 + 6} ${row * 100 + 6}) scale(.88)`}
        >
          <g
            data-dish=""
            style={{ transformBox: "fill-box", transformOrigin: "center" }}
          >
            {hasClue(board, { row, column }) ? (
              <circle cx="50" cy="50" r="42" fill="#fffaf0" />
            ) : (
              dishes[kind]
            )}
          </g>
        </g>
      ))}
    </>
  ),
  Violated: ({ rectangle }) => (
    <>
      <rect {...getBox(rectangle, -2)} fill="#7d1a12" />
      <rect {...getBox(rectangle, 2)} fill="#ef8f82" />
      <rect {...getBox(rectangle, 10)} rx={4} fill="#c23023" />
      {listCells(rectangle).map(({ row, column }) => (
        <circle
          key={`${row}:${column}`}
          cx={column * 100 + 50}
          cy={row * 100 + 50}
          r="34"
          fill="none"
          stroke="#e36a5d"
          strokeWidth="5"
          strokeDasharray="10 9"
        />
      ))}
    </>
  ),
  enter(element) {
    [...element.querySelectorAll("[data-dish]")].forEach((dish, index, all) => {
      dish.animate(
        [
          { transform: "scale(0) translateY(-14px)" },
          { transform: "scale(1.12)", offset: 0.7 },
          { transform: "scale(1)" },
        ],
        {
          duration: 200,
          delay: (index / all.length) * 200,
          easing: "ease-out",
          fill: "backwards",
        },
      );
    });
  },
};
