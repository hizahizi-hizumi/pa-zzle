import type { CSSProperties } from "react";

import type {
  TrialCell,
  TrialFigureProps,
  TrialWorld,
} from "@/games/number-snake/ui/world-trial/trial-world";

/**
 * 敷物の上に立てたドミノ。床を真上から、立っている物を少し手前から見る。
 * 牌はマスの真ん中に立ち、つながりはその真ん中どうしを結ぶ帯で見せる。
 */
const mat = "#6f9da1";
const matShade = "#2f565c";
const navy = "#1f2b3d";
const ivory = "#f7efdd";
const vermilion = "#d0341f";
const ringBlue = "#1747c4";

type Point = readonly [x: number, y: number];

const FALLEN_THICKNESS = 8;
/** 倒れた牌の、数字の半分の後ろの端と、目の半分の先の端。 */
const FALLEN_BACK = -33;
const FALLEN_HEAD = 66;

const RUN_MS = 1500;
const RUN_START_MS = 180;
const FALL_MS = 210;

const styles = `
.domino-drop { animation: domino-drop 210ms cubic-bezier(.3,.1,.4,1) both; }
.domino-lane { stroke-dasharray: 1; animation: domino-lane 200ms ease-out both; }
.domino-rise { animation: domino-rise 150ms cubic-bezier(.2,.9,.3,1.3) var(--domino-at) both; transform-box: fill-box; transform-origin: 50% 100%; }
.domino-stand { animation: domino-tip ${FALL_MS * 0.55}ms ease-in var(--domino-at) both; transform-box: fill-box; transform-origin: 50% 100%; }
.domino-fallen { animation: domino-fall ${FALL_MS * 0.7}ms cubic-bezier(.4,0,.7,1) var(--domino-at) both; }
@keyframes domino-drop { from { transform: translateY(-12px); opacity: 0; } 35% { opacity: 1; } 72% { transform: none; } 85% { transform: translateY(-3px); } to { transform: none; } }
@keyframes domino-lane { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes domino-rise { from { transform: scaleY(0); opacity: 0; } }
@keyframes domino-tip { 65% { opacity: 1; } to { transform: var(--domino-lean); opacity: 0; } }
@keyframes domino-fall { from { transform: scale(.72); opacity: 0; } 45% { opacity: 1; } to { transform: none; } }
@media (prefers-reduced-motion: reduce) {
  .domino-drop, .domino-lane, .domino-rise, .domino-fallen { animation: none; }
  .domino-stand { display: none; }
}`;

const toPath = (points: readonly Point[], [dx, dy]: Point = [0, 0]) =>
  `M${points.map(([x, y]) => `${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)}`).join("L")}Z`;

/** 牌の目。長さのない線の丸い端で描き、1枚分を1つの要素にまとめる。 */
const toDots = (points: readonly Point[]) =>
  points.map(([x, y]) => `M${x.toFixed(1)} ${y.toFixed(1)}h0`).join("");

/** 向き d に沿った長方形。along は d の向き、across はその横幅の半分。 */
function rectAlong(
  [x, y]: Point,
  [dx, dy]: Point,
  [back, head]: Point,
  across: number,
): Point[] {
  const corners: Point[] = [
    [back, -across],
    [head, -across],
    [head, across],
    [back, across],
  ];
  return corners.map(([a, c]) => [x + dx * a - dy * c, y + dy * a + dx * c]);
}

type Look = Pick<TrialCell, "number" | "given" | "separated">;

const getInk = ({ given, separated }: Look) =>
  given ? "#fff8e8" : separated ? vermilion : "#1a2230";

const standingLooks = [
  {
    id: "placed",
    given: false,
    front: ivory,
    top: "#fffdf6",
    pip: "#1a2230",
    edge: "#c9b88f",
  },
  {
    id: "placed-separated",
    given: false,
    front: ivory,
    top: "#fffdf6",
    pip: vermilion,
    edge: vermilion,
  },
  {
    id: "given",
    given: true,
    front: navy,
    top: "#566b89",
    pip: "#fff8e8",
    edge: "#131b28",
  },
  {
    id: "given-separated",
    given: true,
    front: vermilion,
    top: "#f08a74",
    pip: "#fff8e8",
    edge: "#8f2010",
  },
] as const;

/** 立っている牌の絵。初めから立っている牌は、紺の牌を鋼の台に留めてある。 */
function StandingSymbols() {
  return standingLooks.map(({ id, given, front, top, pip, edge }) => (
    <g key={id} id={`domino-${id}`}>
      <path d="M-26 36H30V-14L41 -3V43H-14Z" fill="#17343a" opacity={0.32} />
      {given && (
        <path
          d="M-36 29H36V38H-36Z"
          fill="#c2ced5"
          stroke="#72838f"
          strokeWidth={3}
          strokeLinejoin="round"
        />
      )}
      <rect x={-30} y={-33} width={60} height={69} rx={6} fill={front} />
      <path
        d="M-30-24V-27A6 6 0 0 1-24-33H24A6 6 0 0 1 30-27V-24Z"
        fill={top}
      />
      <path
        d="M-15-18.500h0M0-18.500h0M15-18.500h0M-15-10.500h0M0-10.500h0M15-10.500h0"
        stroke={pip}
        strokeWidth={6.2}
        strokeLinecap="round"
      />
      <rect
        x={-29}
        y={-32}
        width={58}
        height={67}
        rx={5}
        fill="none"
        stroke={edge}
        strokeWidth={id === "placed-separated" ? 6 : 2}
      />
    </g>
  ));
}

function Digits({
  number,
  ink,
  y,
}: {
  number: number;
  ink: string;
  y: number;
}) {
  return (
    <text
      x={-1.3}
      y={y}
      dy="0.355em"
      fill={ink}
      fontSize={44}
      fontWeight={800}
      letterSpacing={-2.6}
      textAnchor="middle"
    >
      {number}
    </text>
  );
}

type StandingTileProps = { cell: Look; ringed: boolean };

function StandingTile({ cell, ringed }: StandingTileProps) {
  const look = `${cell.given ? "given" : "placed"}${cell.separated ? "-separated" : ""}`;
  return (
    <>
      {ringed && (
        <rect
          x={-38}
          y={-41}
          width={76}
          height={85}
          rx={11}
          fill="#fff"
          stroke={ringBlue}
          strokeWidth={6}
        />
      )}
      <use href={`#domino-${look}`} />
      <Digits number={cell.number} ink={getInk(cell)} y={16} />
    </>
  );
}

/** 倒れた牌の目の半分に付く色。1から最後へ向けて、黄から青へ移る。 */
function runColor(part: number): string {
  return `oklch(${(0.79 - part * 0.15).toFixed(3)} 0.13 ${(78 + part * 200).toFixed(0)})`;
}

type FallenTileProps = {
  cell: Look;
  direction: Point;
  /** 最後の牌か。前の牌の下に、目の半分が隠れる。 */
  tail: boolean;
  part: number;
};

function FallenTile({ cell, direction, tail, part }: FallenTileProps) {
  const [back, head] = tail
    ? [-FALLEN_HEAD, -FALLEN_BACK]
    : [FALLEN_BACK, FALLEN_HEAD];
  const [near, far] = tail
    ? [-FALLEN_HEAD, FALLEN_BACK]
    : [-FALLEN_BACK, FALLEN_HEAD];
  const raised: Point = [0, -FALLEN_THICKNESS / 2];
  const face = rectAlong(raised, direction, [back, head], 28);
  const middle = (near + far) / 2 + (tail ? 0 : 1);
  const pips = [-8.5, 8.5].flatMap((along) =>
    rectAlong(raised, direction, [middle + along, middle + along], 17)
      .slice(1, 3)
      .concat(rectAlong(raised, direction, [middle + along, 0], 0).slice(0, 1)),
  );
  const color = runColor(part);
  return (
    <g strokeWidth={6} strokeLinejoin="round" strokeLinecap="round">
      <path
        d={toPath(face, [5, FALLEN_THICKNESS + 7])}
        fill="#17343a"
        opacity={0.32}
      />
      <path
        d={
          toPath(face, [0, FALLEN_THICKNESS]) +
          toPath(face, [0, FALLEN_THICKNESS / 2])
        }
        fill={cell.given ? "#121a28" : "#d9caa6"}
        stroke={cell.given ? "#121a28" : "#d9caa6"}
      />
      <path
        d={toPath(face)}
        fill={cell.given ? "#2b3b55" : "#fffdf6"}
        stroke={cell.given ? "#2b3b55" : "#fffdf6"}
      />
      <path
        d={toPath(rectAlong(raised, direction, [near, far], 28))}
        fill={color}
        stroke={color}
      />
      <path d={toDots(pips)} stroke="#fffdf6" strokeWidth={9.2} />
      <Digits number={cell.number} ink={getInk(cell)} y={raised[1]} />
    </g>
  );
}

type Lane = {
  number: number;
  from: TrialCell;
  to: TrialCell;
  direction: Point;
  crossing: "over" | "under" | null;
};

/** つながった2枚を結ぶ帯。下から順に、敷物から切り離す縁・帯の縁・帯の面。 */
const laneLayers = [
  [matShade, 32],
  ["#a85f0c", 23],
  ["#ffc64d", 16],
] as const;

/** 帯の上に並ぶ小さな牌。列ごとに、側面と天面を1つずつの要素にまとめる。 */
function Minis({ from, to, direction }: Lane) {
  const steps =
    direction[0] === 0
      ? [0.46, 0.6]
      : direction[1] === 0
        ? [0.42, 0.58]
        : [0.39, 0.5, 0.61];
  const places = steps.map(
    (step): Point => [
      from.x + (to.x - from.x) * step,
      from.y + (to.y - from.y) * step,
    ],
  );
  const outlines = places.map((place) =>
    rectAlong(place, direction, [-2.6, 2.6], 9),
  );
  return (
    <>
      <path
        d={outlines
          .map((outline) => toPath(outline, [0, 3]) + toPath(outline))
          .join("")}
        fill="#bd9763"
        stroke="#bd9763"
        strokeWidth={1.6}
      />
      <path
        d={outlines.map((outline) => toPath(outline, [0, -4])).join("")}
        fill="#fffaf0"
        stroke="#fffaf0"
        strokeWidth={1.6}
      />
    </>
  );
}

function Figure({
  size,
  cells,
  emptyCells,
  links,
  placedNow,
  linkedNow,
  completed,
  clearing,
}: TrialFigureProps) {
  const last = size * size;
  const stepMs = RUN_MS / (last - 1);
  const at = (number: number, extra?: CSSProperties) =>
    ({
      "--domino-at": `${Math.round(RUN_START_MS + (number - 1) * stepMs)}ms`,
      ...extra,
    }) as CSSProperties;

  const connected = links.flatMap(({ number, state }) => {
    const from = cells.get(number);
    const to = cells.get(number + 1);
    return state === "connected" && from && to ? [{ number, from, to }] : [];
  });
  const middleOf = ({ from, to }: Pick<Lane, "from" | "to">) =>
    `${from.x + to.x}:${from.y + to.y}`;
  /** 同じ所で交わる2本のうち、大きい数字の帯を上に通す。 */
  const lowest = new Map(
    [...connected].reverse().map((lane) => [middleOf(lane), lane.number]),
  );
  const highest = new Map(
    connected.map((lane) => [middleOf(lane), lane.number]),
  );
  const lanes = connected.map(({ number, from, to }): Lane => {
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const middle = middleOf({ from, to });
    return {
      number,
      from,
      to,
      direction: [(to.x - from.x) / length, (to.y - from.y) / length],
      crossing:
        lowest.get(middle) === highest.get(middle)
          ? null
          : highest.get(middle) === number
            ? "over"
            : "under",
    };
  });
  const directionOf = (number: number): Point =>
    (
      lanes.find((lane) => lane.number === number) ??
      lanes.find((lane) => lane.number === number - 1)
    )?.direction ?? [1, 0];

  /** 手前の牌ほど上に重ねる。 */
  const standing =
    completed && !clearing ? [] : [...cells.values()].sort((a, b) => a.y - b.y);

  return (
    <g>
      <style>{styles}</style>
      <defs>
        <StandingSymbols />
        <pattern
          id="domino-felt"
          width={10}
          height={10}
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M2 2h1.600M7 7h1.600"
            stroke="#fff"
            strokeWidth={1.4}
            opacity={0.13}
          />
        </pattern>
      </defs>
      <rect
        width={size * 100}
        height={size * 100}
        rx={size * 3}
        fill="url(#domino-felt)"
      />
      <rect
        x={size}
        y={size}
        width={size * 98}
        height={size * 98}
        rx={size * 2.4}
        fill="none"
        stroke="#fff"
        strokeWidth={size * 0.22}
        strokeDasharray={`${size * 1.4} ${size}`}
        opacity={0.4}
      />

      <path
        d={emptyCells
          .map(({ x, y }) => `M${x - 24} ${y - 8}h48v16h-48Z`)
          .join("")}
        fill="#4f7d82"
        fillOpacity={0.45}
        stroke="#e8f3f1"
        strokeWidth={3}
        strokeLinejoin="round"
        opacity={0.8}
      />

      {lanes.map((lane) => {
        const { number, from, to, direction, crossing } = lane;
        const fresh = linkedNow.has(number) && !completed;
        // 置いた方へ向かって帯を敷く。
        const [start, end] =
          placedNow.has(number) && !placedNow.has(number + 1)
            ? [to, from]
            : [from, to];
        return (
          <g key={number} fill="none">
            {crossing === "over" && (
              <path
                d={toPath(
                  rectAlong(
                    [(from.x + to.x) / 2 + 3, (from.y + to.y) / 2 + 7],
                    direction,
                    [-26, 26],
                    16,
                  ),
                )}
                fill="#0f2b30"
                opacity={0.5}
              />
            )}
            {laneLayers.map(([stroke, strokeWidth]) => (
              <path
                key={stroke}
                d={`M${start.x} ${start.y}L${end.x} ${end.y}`}
                pathLength={1}
                className={fresh ? "domino-lane" : undefined}
                stroke={stroke}
                strokeWidth={strokeWidth}
              />
            ))}
            {crossing !== "under" && (!completed || clearing) && (
              <g
                className={
                  clearing ? "domino-stand" : fresh ? "domino-rise" : undefined
                }
                style={
                  clearing
                    ? at(number + 0.4, {
                        "--domino-lean": `translate(${direction[0] * 8}px, ${direction[1] * 8}px)`,
                      } as CSSProperties)
                    : ({ "--domino-at": "110ms" } as CSSProperties)
                }
              >
                <Minis {...lane} />
              </g>
            )}
          </g>
        );
      })}

      {completed &&
        [...cells.values()]
          .sort((a, b) => b.number - a.number)
          .map((cell) => (
            <g key={cell.number} transform={`translate(${cell.x} ${cell.y})`}>
              <g
                className={clearing ? "domino-fallen" : undefined}
                style={at(cell.number + 0.5 + (FALL_MS * 0.38) / stepMs)}
              >
                <FallenTile
                  cell={cell}
                  direction={directionOf(cell.number)}
                  tail={cell.number === last}
                  part={(cell.number - 1) / (last - 1)}
                />
              </g>
            </g>
          ))}

      {standing.map((cell) => {
        const [dx, dy] = directionOf(cell.number);
        const lean = `translate(${dx * 30}px, ${dy * 22}px) skewX(${-dx * 34}deg) scaleY(.45)`;
        return (
          <g key={cell.number} transform={`translate(${cell.x} ${cell.y})`}>
            <g
              className={
                clearing
                  ? "domino-stand"
                  : placedNow.has(cell.number)
                    ? "domino-drop"
                    : undefined
              }
              style={
                clearing
                  ? at(cell.number, { "--domino-lean": lean } as CSSProperties)
                  : undefined
              }
            >
              <StandingTile cell={cell} ringed={cell.ringed} />
            </g>
          </g>
        );
      })}
    </g>
  );
}

const floorBoards = [
  ["#e6dece", 90],
  ["#e3dbca", 330],
  ["#e8e0d1", 200],
  ["#e5dccc", 440],
] as const;

function Page() {
  return (
    <div className="size-full bg-[#e6dfd1]">
      <svg aria-hidden="true" className="size-full">
        <defs>
          <pattern
            id="domino-floor"
            width={480}
            height={288}
            patternUnits="userSpaceOnUse"
          >
            {floorBoards.map(([fill, seam], index) => (
              <g key={fill} transform={`translate(0 ${index * 72})`}>
                <rect width={480} height={72} fill={fill} />
                <path
                  d={`M${seam} 0V72M0 20Q120 14 240 21T480 20M0 47Q140 53 260 46T480 47`}
                  fill="none"
                  stroke="#c9bb9f"
                  strokeWidth={0.8}
                  opacity={0.32}
                />
              </g>
            ))}
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#domino-floor)" />
      </svg>
    </div>
  );
}

export const world: TrialWorld = {
  id: "domino",
  label: "ドミノ",
  Page,
  boardStyle: {
    backgroundColor: mat,
    borderRadius: "3%",
    boxShadow: "0 1px 0 #4f7a7f, 0 3px 6px rgb(50 40 20 / 0.35)",
  },
  Figure,
  padStyle: {
    backgroundColor: "#cfc3ab",
    borderRadius: "0.5rem",
    boxShadow: "inset 0 2px 5px rgb(70 50 20 / 0.4), 0 1px 0 #fff8",
  },
  Piece: ({ number, selected }) => (
    <g transform="translate(50 50)">
      <StandingTile
        cell={{ number, given: false, separated: false }}
        ringed={selected}
      />
    </g>
  ),
  clearMs: 2100,
};
