import type { ReactNode } from "react";

import {
  getBox,
  listCells,
  sweepIn,
  type TrialWorld,
} from "@/games/shikaku/ui/world-trial/trial-world";

const cropGrounds = [
  "#edc65a",
  "#8fcbe0",
  "#a9c078",
  "#6fa85c",
  "#d9e3a5",
  "#b98f63",
];

/** 畝は長い辺に沿わせる。 */
function Rows({
  id,
  vertical,
  children,
  size = 25,
}: {
  id: string;
  vertical: boolean;
  children: ReactNode;
  size?: number;
}) {
  return (
    <pattern
      id={`tw-field-${id}-${vertical ? "v" : "h"}`}
      width="50"
      height={size}
      patternUnits="userSpaceOnUse"
      patternTransform={vertical ? "rotate(90)" : undefined}
    >
      {children}
    </pattern>
  );
}

export const fieldWorld: TrialWorld = {
  label: "畑",
  page: { backgroundColor: "#cfdfb4" },
  rim: { backgroundColor: "#a9bf83" },
  finishRim: {
    borderColor: "#6f9a58",
    outline: "2px solid #f1e6bf",
    outlineOffset: -10,
  },
  draft: { line: "#ffffff", edge: "#4a2f18", wash: "#ffffff1f" },
  clue: {
    ground: { fill: "#fff8e6" },
    piece: { fill: "#2f2a17", halo: "#fffbe9" },
    violated: { fill: "#ffffff" },
  },
  Defs: () =>
    [false, true].map((vertical) => (
      <g key={String(vertical)}>
        <Rows id="0" vertical={vertical}>
          <path d="M0 6H50" stroke="#d6a43a" strokeWidth="5" />
          <path
            d="M4 18l7-6 7 6M29 18l7-6 7 6"
            stroke="#f9e19a"
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
          />
        </Rows>
        <Rows id="1" vertical={vertical}>
          <path d="M0 22H50" stroke="#b9e2ee" strokeWidth="3" />
          <path
            d="M12 15v-9M8 15l-3-6M16 15l3-6M37 15v-9M33 15l-3-6M41 15l3-6"
            stroke="#3f8f57"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </Rows>
        <Rows id="2" vertical={vertical}>
          <g fill="#8f73c4">
            <circle cx="8" cy="12" r="8" />
            <circle cx="25" cy="12" r="8" />
            <circle cx="42" cy="12" r="8" />
          </g>
          <g fill="#b9a2e2">
            <circle cx="6" cy="9" r="4" />
            <circle cx="23" cy="9" r="4" />
            <circle cx="40" cy="9" r="4" />
          </g>
        </Rows>
        <Rows id="3" vertical={vertical}>
          <rect y="3" width="50" height="16" rx="0" fill="#3f7d3c" />
          <path
            d="M0 7H50"
            stroke="#8fc873"
            strokeWidth="4"
            strokeDasharray="14 5"
            strokeLinecap="round"
          />
        </Rows>
        <Rows id="4" vertical={vertical}>
          <path d="M0 13H50" stroke="#9cb562" strokeWidth="7" />
          <g fill="#ffffff">
            <circle cx="9" cy="11" r="6" />
            <circle cx="27" cy="15" r="6" />
            <circle cx="43" cy="10" r="6" />
          </g>
        </Rows>
        <Rows id="5" vertical={vertical}>
          <g fill="#4fae8f">
            <circle cx="12.5" cy="12.5" r="10" />
            <circle cx="37.5" cy="12.5" r="10" />
          </g>
          <g fill="#a6e0c4">
            <circle cx="11" cy="11" r="5" />
            <circle cx="36" cy="11" r="5" />
          </g>
        </Rows>
      </g>
    )),
  Ground: ({ board: { rows, columns } }) => (
    <>
      <rect width={columns * 100} height={rows * 100} fill="#8f6541" />
      {listCells({ top: 0, left: 0, height: rows, width: columns }).map(
        ({ row, column }) => (
          <g
            key={`${row}:${column}`}
            transform={`translate(${column * 100} ${row * 100})`}
          >
            <rect
              x="4"
              y="4"
              width="92"
              height="92"
              rx="8"
              fill={(row + column) % 2 ? "#6f482b" : "#784f31"}
            />
            <path
              d="M16 24h14M62 18h12M70 78h14M20 74h10"
              stroke="#8f6544"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </g>
        ),
      )}
    </>
  ),
  Piece: ({ rectangle, kind }) => {
    const vertical = rectangle.height > rectangle.width;
    const box = getBox(rectangle, 9);
    return (
      <>
        <rect {...getBox(rectangle, -2)} fill="#efe3bb" />
        <rect {...box} rx={8} fill={cropGrounds[kind]} />
        <rect
          {...box}
          rx={8}
          fill={`url(#tw-field-${kind}-${vertical ? "v" : "h"})`}
        />
        <rect {...box} rx={8} fill="none" stroke="#00000022" strokeWidth={4} />
      </>
    );
  },
  Violated: ({ rectangle }) => (
    <>
      <rect {...getBox(rectangle, -2)} fill="#efe3bb" />
      <rect {...getBox(rectangle, 9)} rx={8} fill="#c8402f" />
      {listCells(rectangle).map(({ row, column }) => (
        <path
          key={`${row}:${column}`}
          transform={`translate(${column * 100} ${row * 100})`}
          d="M12 30l22 6 8 26 26 8 20 18M42 62l-20 24M68 70l4-34 18-18"
          fill="none"
          stroke="#8f2418"
          strokeWidth="5"
          strokeLinejoin="round"
        />
      ))}
    </>
  ),
  Finish: ({ board: { rows, columns } }) => (
    <g fill="#24401c" opacity=".16">
      <ellipse
        cx={columns * 28}
        cy={rows * 24}
        rx={columns * 22}
        ry={rows * 10}
      />
      <ellipse
        cx={columns * 42}
        cy={rows * 29}
        rx={columns * 16}
        ry={rows * 9}
      />
      <ellipse
        cx={columns * 74}
        cy={rows * 72}
        rx={columns * 18}
        ry={rows * 9}
      />
    </g>
  ),
  enter: (element, rectangle) => sweepIn(element, rectangle, 320),
};
