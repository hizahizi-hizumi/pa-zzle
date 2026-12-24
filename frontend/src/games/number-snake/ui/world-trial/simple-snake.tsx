import type { CSSProperties } from "react";

import type {
  TrialCell,
  TrialFigureProps,
  TrialWorld,
} from "@/games/number-snake/ui/world-trial/trial-world";

type NumberTone = { fill: string | null; ink: string; weight?: number };

/** 平らな面と1本の胴だけで描く蛇。影・階調・模様は使わない。 */
export type SimpleSnakeLook = {
  id: string;
  label: string;
  page: string;
  board: string;
  /** マスの区切り。`lines` は細い線、`dots` は空いたマスの点。 */
  grid: { kind: "lines" | "dots"; color: string };
  body: { width: number; color: string; doneColor: string };
  /** 最初から見えている数字と、置いた数字の地。`null` は地を敷かず、数字の色だけで分ける。 */
  given: NumberTone;
  placed: NumberTone;
  spotRadius: number;
  /** 頭としっぽ。 */
  head: { fill: string; ink: string };
  ring: string;
  separated: { fill: string; ink: string };
  pad: string;
  focus: string;
};

const RUN_START_MS = 100;
const RUN_MS = 950;
const NOD_MS = 420;
const CLEAR_MS = RUN_START_MS + RUN_MS + NOD_MS + 330;
/** 曲がり角を丸め始める、マスの中心からの距離。 */
const BEND = 17;
/** 交わりで下を通る胴の切り口と、上を通る胴との間。 */
const CROSSING_GAP = 6;
/** 隣の切れとの境目に、板の色を透けさせないための重なり。 */
const SEAM_OVERLAP = 1.5;

function createCss(id: string) {
  return `
.${id}-num{font:700 44px ui-sans-serif,system-ui,sans-serif;letter-spacing:-.04em;font-variant-numeric:tabular-nums;text-anchor:middle}
.${id}-pop,.${id}-head{transform-box:fill-box;transform-origin:center}
@media (prefers-reduced-motion:no-preference){
.${id}-pop{animation:${id}-pop 180ms cubic-bezier(.2,.9,.3,1.25) backwards}
.${id}-grow{stroke-dasharray:1;animation:${id}-grow 160ms ease-out backwards}
.${id}-run{stroke-dasharray:1;animation:${id}-grow linear backwards}
.${id}-nod{animation:${id}-nod ${NOD_MS}ms cubic-bezier(.3,.8,.4,1) ${RUN_START_MS + RUN_MS - 40}ms backwards}
.${id}-tongue{animation:${id}-tongue 200ms ease-out ${RUN_START_MS + RUN_MS + 120}ms backwards}
}
@keyframes ${id}-pop{from{transform:scale(.5)}}
@keyframes ${id}-grow{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes ${id}-nod{40%{transform:scale(1.16)}}
@keyframes ${id}-tongue{from{transform:scaleX(0)}}
`;
}

/** 頭としっぽが向く角度。つながった相手の反対、つながる前は盤の外側。 */
function getOutwardAngle(
  cell: TrialCell,
  neighbor: TrialCell | undefined,
  size: number,
) {
  const center = (size - 1) / 2;
  const from = neighbor ?? { row: center, column: center };
  const x = cell.column - from.column;
  const y = cell.row - from.row;
  return x === 0 && y === 0
    ? -90
    : Math.round((Math.atan2(y, x) * 180) / Math.PI / 45) * 45;
}

/** 斜めに交わる2組のうち、下を通る組。数字の大きい方が上を通る。 */
function listUnderpassNumbers(
  linked: ReadonlySet<number>,
  cells: ReadonlyMap<number, TrialCell>,
): ReadonlySet<number> {
  const seen = new Map<string, number>();
  const underpasses = new Set<number>();
  for (const number of [...linked].sort((a, b) => a - b)) {
    const from = cells.get(number);
    const to = cells.get(number + 1);
    if (!from || !to || from.x === to.x || from.y === to.y) {
      continue;
    }
    const key = `${from.x + to.x},${from.y + to.y}`;
    const under = seen.get(key);
    if (under !== undefined) {
      underpasses.add(under);
    }
    seen.set(key, number);
  }
  return underpasses;
}

export function createSimpleSnake(look: SimpleSnakeLook): TrialWorld {
  const { id, body, board, grid, given, placed, spotRadius, head } = look;
  const css = createCss(id);
  const half = body.width / 2;
  const headRadius = Math.max(half, spotRadius) + 6;

  function NumberText({
    number,
    fill,
    weight = 700,
    x = 0,
    y = 0,
  }: NumberTextProps) {
    return (
      <text
        className={`${id}-num`}
        style={{ fontWeight: weight }}
        x={x}
        y={y + 15.5}
        fill={fill}
      >
        {number}
      </text>
    );
  }

  function Head({ cell, angle, showsTongue, nods }: HeadProps) {
    const radians = (angle * Math.PI) / 180;
    const r = headRadius;
    return (
      <g transform={`translate(${cell.x} ${cell.y})`}>
        <g className={`${id}-head${nods ? ` ${id}-nod` : ""}`}>
          <g transform={`rotate(${angle})`}>
            {showsTongue && (
              <g transform={`translate(${r + 8} 0)`}>
                <path
                  className={`${id}-tongue`}
                  d="M-5 0H8M7 0l8 -7M7 0l8 7"
                  fill="none"
                  stroke={look.separated.fill}
                  strokeWidth="5"
                  strokeLinecap="round"
                />
              </g>
            )}
            <Shape
              cell={cell}
              d={`M-8 ${-r}H0C${r * 0.8} ${-r} ${r + 12} ${-r * 0.6} ${r + 12} 0S${r * 0.8} ${r} 0 ${r}H-8A${r} ${r} 0 0 1 -8 ${-r}Z`}
              fill={head.fill}
            />
            {[-1, 1].map((side) => (
              <g
                key={side}
                transform={`translate(${r * 0.84} ${side * r * 0.5})`}
              >
                <circle r="7" fill="#fff" />
                <circle cx="2" r="3.8" fill="#1c2430" />
              </g>
            ))}
          </g>
          <NumberText
            number={cell.number}
            x={-6 * Math.cos(radians)}
            y={-6 * Math.sin(radians)}
            fill={cell.separated ? look.separated.ink : head.ink}
          />
        </g>
      </g>
    );
  }

  /** 頭としっぽの輪は、丸ではなく、その形の縁に沿わせる。 */
  function Shape({ cell, d, fill }: ShapeProps) {
    return (
      <>
        {cell.ringed && (
          <>
            <path d={d} fill="none" stroke={look.ring} strokeWidth="19" />
            <path d={d} fill="none" stroke={board} strokeWidth="8" />
          </>
        )}
        <path d={d} fill={cell.separated ? look.separated.fill : fill} />
      </>
    );
  }

  function Tail({ cell, angle }: TailProps) {
    return (
      <g transform={`translate(${cell.x} ${cell.y}) rotate(${angle})`}>
        <Shape
          cell={cell}
          d={`M0 ${-spotRadius}C${spotRadius * 0.95} ${-spotRadius} 34 -4 51 -15C49 12 ${spotRadius * 0.85} ${spotRadius} 0 ${spotRadius}A${spotRadius} ${spotRadius} 0 0 1 0 ${-spotRadius}Z`}
          fill={head.fill}
        />
      </g>
    );
  }

  function Spot({ cell, isPlacedNow }: SpotProps) {
    // 1の地は、しっぽの形が持つ。
    const isTail = cell.number === 1;
    const tone = isTail
      ? { fill: null, ink: head.ink, weight: undefined }
      : cell.given
        ? given
        : placed;
    const fill = cell.separated && !isTail ? look.separated.fill : tone.fill;
    return (
      <g transform={`translate(${cell.x} ${cell.y})`}>
        <g className={isPlacedNow ? `${id}-pop` : undefined}>
          {fill && <circle r={spotRadius} fill={fill} />}
          <NumberText
            number={cell.number}
            fill={cell.separated ? look.separated.ink : tone.ink}
            weight={tone.weight}
          />
        </g>
      </g>
    );
  }

  function Figure(props: TrialFigureProps) {
    const { size, cells, emptyCells, links, completed } = props;
    const last = size * size;
    const linked = new Set(
      links
        .filter(({ state }) => state === "connected")
        .map(({ number }) => number),
    );
    const tail = cells.get(1);
    const headCell = cells.get(last);
    const underpasses = listUnderpassNumbers(linked, cells);
    // 数字ごとに、前後のマスとの中間までを1切れにする。置いた数字の胴だけを伸ばし、完成の色を順に通せる。
    const pieces = [...cells.values()]
      .sort((a, b) => a.number - b.number)
      .map((cell) => {
        const { number } = cell;
        const before = linked.has(number - 1)
          ? cells.get(number - 1)
          : undefined;
        const after = linked.has(number) ? cells.get(number + 1) : undefined;
        const toward = (other: TrialCell, distance: number) => {
          const length = Math.hypot(other.x - cell.x, other.y - cell.y);
          return `${cell.x + ((other.x - cell.x) * distance) / length} ${cell.y + ((other.y - cell.y) * distance) / length}`;
        };
        const reach = (other: TrialCell, link: number) =>
          Math.hypot(other.x - cell.x, other.y - cell.y) / 2 -
          (underpasses.has(link) ? half + CROSSING_GAP : -SEAM_OVERLAP);
        const beforeReach = before ? reach(before, number - 1) : 0;
        const afterReach = after ? reach(after, number) : 0;
        const center = `${cell.x} ${cell.y}`;
        let d = `M${center}h.01`;
        if (before && after) {
          d = `M${toward(before, beforeReach)}L${toward(before, BEND)}Q${center} ${toward(after, BEND)}L${toward(after, afterReach)}`;
        } else if (before) {
          d = `M${toward(before, beforeReach)}L${center}`;
        } else if (after) {
          d = `M${center}L${toward(after, afterReach)}`;
        }
        return {
          cell,
          d,
          hasEnd: !(before && after),
          length: [before, after].reduce(
            (total, other) =>
              total +
              (other ? Math.hypot(other.x - cell.x, other.y - cell.y) / 2 : 0),
            0,
          ),
          key: `${number}-${before !== undefined}-${after !== undefined}`,
        };
      });
    const wholeLength = pieces.reduce((total, { length }) => total + length, 0);
    let passedLength = 0;
    const line = {
      fill: "none",
      strokeWidth: body.width,
      strokeLinejoin: "round",
    } as const;

    return (
      <>
        <style>{css}</style>
        {grid.kind === "lines" ? (
          <path
            d={Array.from({ length: size - 1 }, (_, index) => {
              const at = (index + 1) * 100;
              return `M${at} 0V${size * 100}M0 ${at}H${size * 100}`;
            }).join("")}
            stroke={grid.color}
            strokeWidth={size * 0.32}
          />
        ) : (
          emptyCells.map(({ row, column, x, y }) => (
            <circle
              key={`${row}-${column}`}
              cx={x}
              cy={y}
              r="9"
              fill={grid.color}
            />
          ))
        )}
        {pieces.map(({ cell, d, hasEnd, key }) => (
          <g key={key}>
            {hasEnd && (
              <circle cx={cell.x} cy={cell.y} r={half} fill={body.color} />
            )}
            <path
              className={
                props.placedNow.has(cell.number) ? `${id}-grow` : undefined
              }
              pathLength={1}
              d={d}
              stroke={body.color}
              {...line}
            />
          </g>
        ))}
        {completed &&
          pieces.map(({ cell, d, length }) => {
            const startMs =
              RUN_START_MS + (RUN_MS * passedLength) / wholeLength;
            passedLength += length;
            return (
              <path
                key={`done-${cell.number}`}
                className={props.clearing ? `${id}-run` : undefined}
                style={{
                  animationDelay: `${startMs}ms`,
                  animationDuration: `${(RUN_MS * length) / wholeLength}ms`,
                }}
                pathLength={1}
                d={d}
                stroke={body.doneColor}
                {...line}
              />
            );
          })}
        {tail && (
          <Tail
            cell={tail}
            angle={getOutwardAngle(
              tail,
              linked.has(1) ? cells.get(2) : undefined,
              size,
            )}
          />
        )}
        {[...cells.values()].map((cell) =>
          cell.number === last ? null : (
            <Spot
              key={cell.number}
              cell={cell}
              isPlacedNow={props.placedNow.has(cell.number)}
            />
          ),
        )}
        {headCell && (
          <Head
            cell={headCell}
            angle={getOutwardAngle(
              headCell,
              linked.has(last - 1) ? cells.get(last - 1) : undefined,
              size,
            )}
            showsTongue={completed}
            nods={props.clearing}
          />
        )}
        {[...cells.values()]
          .filter(
            ({ number, ringed }) => ringed && number !== 1 && number !== last,
          )
          .map(({ number, x, y }) => (
            <g key={`ring-${number}`} fill="none">
              <circle
                cx={x}
                cy={y}
                r={spotRadius + 6}
                stroke={board}
                strokeWidth="13"
              />
              <circle
                cx={x}
                cy={y}
                r={spotRadius + 8}
                stroke={look.ring}
                strokeWidth="6"
              />
            </g>
          ))}
      </>
    );
  }

  const focus = { "--bead-focus": look.focus } as CSSProperties;
  return {
    id,
    label: look.label,
    Page: () => (
      <div className="absolute inset-0" style={{ background: look.page }} />
    ),
    boardStyle: {
      ...focus,
      background: board,
      boxShadow: "none",
      borderRadius: 14,
    },
    Figure,
    padStyle: {
      ...focus,
      "--bead-hollow": grid.color,
      background: look.pad,
      boxShadow: "none",
    } as CSSProperties,
    Piece: ({ number, selected }) => (
      <g transform="translate(50 50)">
        <style>{css}</style>
        <circle r="38" fill={placed.fill ?? body.color} />
        <NumberText number={number} fill={placed.ink} weight={placed.weight} />
        {selected && (
          <circle r="45" fill="none" stroke={look.ring} strokeWidth="6" />
        )}
      </g>
    ),
    clearMs: CLEAR_MS,
  };
}

type NumberTextProps = {
  number: number;
  fill: string;
  weight?: number;
  x?: number;
  y?: number;
};
type HeadProps = {
  cell: TrialCell;
  angle: number;
  showsTongue: boolean;
  nods: boolean;
};
type TailProps = { cell: TrialCell; angle: number };
type ShapeProps = { cell: TrialCell; d: string; fill: string };
type SpotProps = { cell: TrialCell; isPlacedNow: boolean };
