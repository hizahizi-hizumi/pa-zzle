import {
  getBox,
  listCells,
  type TrialWorld,
} from "@/games/shikaku/ui/world-trial/trial-world";

type Flavor = { face: string; light: string; dark: string; topping: string };

const flavors: readonly Flavor[] = [
  { face: "#dfa04a", light: "#f3c47c", dark: "#a96f25", topping: "#8a4f1c" },
  { face: "#f4e7cf", light: "#fffaf0", dark: "#cdb892", topping: "#7b4a2c" },
  { face: "#aebf62", light: "#cbd98b", dark: "#7c8c38", topping: "#e9efc4" },
  { face: "#efb3bd", light: "#fad3d9", dark: "#c27f8b", topping: "#fff6f4" },
  { face: "#b97b4c", light: "#d59f73", dark: "#83502a", topping: "#f3ddc0" },
  { face: "#b3a3d6", light: "#d1c6ea", dark: "#8171ad", topping: "#f6f0ff" },
];

function Slab({
  box,
  colors,
}: {
  box: ReturnType<typeof getBox>;
  colors: Omit<Flavor, "topping">;
}) {
  const { x, y, width, height } = box;
  const b = 11;
  return (
    <>
      <rect {...box} rx={10} fill={colors.dark} />
      <path
        d={`M${x + 10} ${y}H${x + width - 4}L${x + width - b} ${y + b}H${x + b}V${y + height - b}L${x} ${y + height - 6}V${y + 10}Q${x} ${y} ${x + 10} ${y}Z`}
        fill={colors.light}
      />
      <rect
        x={x + b}
        y={y + b}
        width={width - b * 2}
        height={height - b * 2}
        rx={5}
        fill={colors.face}
      />
    </>
  );
}

export const chocoWorld: TrialWorld = {
  label: "チョコ",
  page: { backgroundColor: "#ead9c4" },
  rim: { backgroundColor: "#d9b77f" },
  finishRim: {
    borderColor: "#5b2b3a #4b2230 #3d1a26 #552836",
    outline: "2px solid #e6c06a",
    outlineOffset: -10,
  },
  draft: { line: "#ffffff", edge: "#26120a", wash: "#ffffff1f" },
  clue: {
    ground: { fill: "#f7dfc0" },
    piece: { fill: "#2c140a", halo: "#fff4e0d9" },
    violated: { fill: "#ffffff" },
  },
  Defs: () => (
    <>
      <pattern
        id="tw-choco-0"
        width="60"
        height="60"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M-5 35L35 -5M25 65L65 25"
          stroke={flavors[0]?.topping}
          strokeWidth="5"
          strokeLinecap="round"
          opacity=".55"
        />
      </pattern>
      <pattern
        id="tw-choco-1"
        width="50"
        height="50"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M-50 14q12.5 -14 25 0t25 0t25 0t25 0t25 0t25 0"
          fill="none"
          stroke={flavors[1]?.topping}
          strokeWidth="5"
          opacity=".5"
        />
      </pattern>
      <pattern
        id="tw-choco-2"
        width="40"
        height="40"
        patternUnits="userSpaceOnUse"
      >
        <g fill={flavors[2]?.topping} opacity=".8">
          <circle cx="8" cy="10" r="3" />
          <circle cx="26" cy="6" r="2" />
          <circle cx="33" cy="25" r="3" />
          <circle cx="14" cy="31" r="2.4" />
        </g>
      </pattern>
      <pattern
        id="tw-choco-3"
        width="44"
        height="44"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M0 22H44"
          stroke={flavors[3]?.topping}
          strokeWidth="7"
          opacity=".8"
        />
      </pattern>
      <pattern
        id="tw-choco-4"
        width="50"
        height="50"
        patternUnits="userSpaceOnUse"
      >
        <g fill={flavors[4]?.topping} opacity=".75">
          <ellipse cx="13" cy="13" rx="7" ry="4" transform="rotate(35 13 13)" />
          <ellipse
            cx="38"
            cy="36"
            rx="7"
            ry="4"
            transform="rotate(-25 38 36)"
          />
        </g>
      </pattern>
      <pattern
        id="tw-choco-5"
        width="40"
        height="40"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M0 0L40 40M40 0L0 40"
          stroke={flavors[5]?.topping}
          strokeWidth="3"
          opacity=".6"
        />
      </pattern>
    </>
  ),
  Ground: ({ board: { rows, columns } }) => (
    <>
      <rect width={columns * 100} height={rows * 100} fill="#1e0e08" />
      {listCells({ top: 0, left: 0, height: rows, width: columns }).map(
        ({ row, column }) => (
          <g
            key={`${row}:${column}`}
            transform={`translate(${column * 100} ${row * 100})`}
          >
            <rect x="1.5" y="1.5" width="97" height="97" fill="#331a0f" />
            <path d="M1.5 1.5H98.5L86 14H14V86L1.5 98.5Z" fill="#6b4029" />
            <rect x="14" y="14" width="72" height="72" rx="3" fill="#4a2817" />
          </g>
        ),
      )}
    </>
  ),
  Piece: ({ rectangle, kind }) => {
    const box = getBox(rectangle, 7);
    const colors = flavors[kind];
    return (
      colors && (
        <>
          <rect {...getBox(rectangle, -2)} fill="#1e0e08" />
          <Slab box={box} colors={colors} />
          <rect
            x={box.x + 15}
            y={box.y + 15}
            width={box.width - 30}
            height={box.height - 30}
            rx={4}
            fill={`url(#tw-choco-${kind})`}
          />
        </>
      )
    );
  },
  Violated: ({ rectangle }) => (
    <>
      <rect {...getBox(rectangle, -2)} fill="#1e0e08" />
      <Slab
        box={getBox(rectangle, 7)}
        colors={{ face: "#c93226", light: "#ea7063", dark: "#8a1e16" }}
      />
      {listCells(rectangle).map(({ row, column }) => (
        <path
          key={`${row}:${column}`}
          transform={`translate(${column * 100} ${row * 100})`}
          d="M16 78l20-9 12 13 18-20 16 8"
          fill="none"
          stroke="#7d1a12"
          strokeWidth="5"
          strokeLinejoin="round"
        />
      ))}
    </>
  ),
  enter(element) {
    element.animate(
      [
        { transform: "scale(1)" },
        { transform: "scale(.94) rotate(-1.2deg)", offset: 0.35 },
        { transform: "scale(1)" },
      ],
      { duration: 240, easing: "cubic-bezier(.2,.8,.3,1.2)" },
    );
  },
};
