import type { CSSProperties } from "react";

import type { NumberSnakeLink } from "@/games/number-snake/puzzle/rules";
import type {
  TrialCell,
  TrialFigureProps,
  TrialPieceProps,
  TrialWorld,
} from "@/games/number-snake/ui/world-trial/trial-world";

// 光は左上から。立体は、左上の明るみ・右下の沈み・右下へ落ちる影でそろえる。

const CLEAR_MS = 2100;
const CLEAR_RUN_START_MS = 120;
const CLEAR_RUN_MS = 1150;
const CLEAR_FINISH_MS = CLEAR_RUN_START_MS + CLEAR_RUN_MS + 80;

const VELVET = "#1d4038";
const VELVET_DEEP = "#0f2a24";
const RING = "#9df3e4";

/** 布の毛並みや石の地のむら。1枚の絵として1度だけ描かれる。 */
function grain(
  frequency: string,
  octaves: number,
  colorMatrix: string,
  size: number,
) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'><filter id='g' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='${frequency}' numOctaves='${octaves}' seed='7' stitchTiles='stitch'/><feColorMatrix values='${colorMatrix}'/></filter><rect width='100%' height='100%' filter='url(#g)'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const velvetNap = grain(
  "0.55",
  3,
  "0 0 0 0 0.62  0 0 0 0 0.9  0 0 0 0 0.8  0 0 0 0.62 -0.26",
  220,
);
const linenWeave = grain(
  "0.75",
  2,
  "0 0 0 0 0.42  0 0 0 0 0.36  0 0 0 0 0.28  0 0 0 0.5 -0.2",
  220,
);

const css = `
.necklace-num{font-family:ui-sans-serif,system-ui,sans-serif;font-weight:700;font-size:43px;letter-spacing:-.045em;font-variant-numeric:tabular-nums;text-anchor:middle}
.necklace-pop,.necklace-drop,.necklace-flash,.necklace-clasp{transform-box:fill-box;transform-origin:center}
.necklace-flash{opacity:0}
@media (prefers-reduced-motion:no-preference){
.necklace-drop{animation:necklace-drop 240ms cubic-bezier(.2,.9,.3,1.15) backwards}
.necklace-pop{animation:necklace-pop 200ms cubic-bezier(.2,.9,.3,1.3) backwards}
.necklace-taut{animation:necklace-taut 180ms ease-out backwards}
.necklace-run .necklace-flash{animation:necklace-flash 460ms ease-out backwards}
.necklace-run .necklace-halo{animation:necklace-fade 380ms ease-out backwards}
.necklace-run .necklace-late{animation:necklace-fade 520ms ease-out ${CLEAR_FINISH_MS}ms backwards}
.necklace-run .necklace-clasp{animation:necklace-clasp 420ms cubic-bezier(.2,.9,.3,1.2) ${CLEAR_FINISH_MS}ms backwards}
}
@keyframes necklace-drop{from{transform:translateY(-14%) scale(1.22)}}
@keyframes necklace-pop{from{transform:scale(0)}}
@keyframes necklace-taut{from{opacity:0}}
@keyframes necklace-fade{from{opacity:0}}
@keyframes necklace-flash{0%{opacity:0;transform:scale(.6)}35%{opacity:.8;transform:scale(1.1)}100%{opacity:0;transform:scale(1.25)}}
@keyframes necklace-clasp{from{opacity:0;transform:scale(1.4)}}
`;

function Defs() {
  return (
    <defs>
      <radialGradient id="necklace-pearl" cx="0.36" cy="0.3" r="0.74">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.42" stopColor="#fbf6ef" />
        <stop offset="0.7" stopColor="#e9ddd4" />
        <stop offset="0.9" stopColor="#bfaea8" />
        <stop offset="1" stopColor="#d8cbc6" />
      </radialGradient>
      <radialGradient id="necklace-luster" cx="0.68" cy="0.78" r="0.42">
        <stop offset="0" stopColor="#ffd9e2" stopOpacity="0.75" />
        <stop offset="0.6" stopColor="#d6f0e4" stopOpacity="0.4" />
        <stop offset="1" stopColor="#d6f0e4" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="necklace-rose" cx="0.36" cy="0.3" r="0.74">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.45" stopColor="#ffe9e4" />
        <stop offset="0.78" stopColor="#f6b9ae" />
        <stop offset="1" stopColor="#d97b70" />
      </radialGradient>
      <radialGradient id="necklace-lapis" cx="0.36" cy="0.28" r="0.8">
        <stop offset="0" stopColor="#4a6fc4" />
        <stop offset="0.4" stopColor="#24459a" />
        <stop offset="0.85" stopColor="#122560" />
        <stop offset="1" stopColor="#1c3680" />
      </radialGradient>
      <radialGradient id="necklace-ruby" cx="0.36" cy="0.28" r="0.8">
        <stop offset="0" stopColor="#f0655a" />
        <stop offset="0.4" stopColor="#cf2a2a" />
        <stop offset="0.9" stopColor="#8f0f1a" />
        <stop offset="1" stopColor="#b3242a" />
      </radialGradient>
      <linearGradient
        id="necklace-gold-rim"
        x1="0.12"
        y1="0.08"
        x2="0.88"
        y2="0.92"
      >
        <stop offset="0" stopColor="#fff3c2" />
        <stop offset="0.35" stopColor="#e2b651" />
        <stop offset="0.7" stopColor="#9a6a1c" />
        <stop offset="1" stopColor="#e6bf66" />
      </linearGradient>
      <radialGradient id="necklace-gold" cx="0.35" cy="0.3" r="0.75">
        <stop offset="0" stopColor="#fffbe0" />
        <stop offset="0.3" stopColor="#f3cf6c" />
        <stop offset="0.72" stopColor="#b98328" />
        <stop offset="1" stopColor="#7a4f12" />
      </radialGradient>
      <linearGradient id="necklace-cap-gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#c08c30" />
        <stop offset="0.3" stopColor="#fff3bf" />
        <stop offset="0.6" stopColor="#dba945" />
        <stop offset="1" stopColor="#85591a" />
      </linearGradient>
      <radialGradient id="necklace-hollow" cx="0.6" cy="0.68" r="0.62">
        <stop offset="0" stopColor="#2c5a4f" />
        <stop offset="0.55" stopColor="#1b3f37" />
        <stop offset="1" stopColor="#0b211c" />
      </radialGradient>
      <radialGradient id="necklace-shadow">
        <stop offset="0.6" stopColor="#04120f" stopOpacity="0.62" />
        <stop offset="1" stopColor="#04120f" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="necklace-glow">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.45" stopColor="#fff3c9" stopOpacity="0.8" />
        <stop offset="1" stopColor="#ffe49a" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="necklace-halo">
        <stop offset="0.3" stopColor="#8fe3b4" stopOpacity="0.2" />
        <stop offset="0.6" stopColor="#74d8a4" stopOpacity="0.1" />
        <stop offset="1" stopColor="#74d8a4" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="necklace-spot" cx="0.38" cy="0.3" r="0.85">
        <stop offset="0" stopColor="#fff0c4" stopOpacity="0.3" />
        <stop offset="0.6" stopColor="#ffe9b0" stopOpacity="0.08" />
        <stop offset="1" stopColor="#ffe9b0" stopOpacity="0" />
      </radialGradient>
      <symbol id="necklace-empty" viewBox="-50 -50 100 100" overflow="visible">
        <circle r="24" fill="url(#necklace-hollow)" />
        <path
          d="M-15 18.6A24 24 0 0 0 23.8 3"
          fill="none"
          stroke="#7fb3a3"
          strokeOpacity="0.45"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </symbol>
      <symbol id="necklace-glint" viewBox="-50 -50 100 100" overflow="visible">
        <path
          d="M-31 -50Q-29.5 -33 -14 -31Q-29.5 -29 -31 -12Q-32.5 -29 -48 -31Q-32.5 -33 -31 -50Z"
          fill="#fffdf0"
        />
      </symbol>
      <symbol id="necklace-bead" viewBox="-50 -50 100 100" overflow="visible">
        <circle r="11" fill="url(#necklace-gold)" />
        <ellipse
          cx="-4"
          cy="-5"
          rx="3.6"
          ry="2.4"
          fill="#fffdf0"
          transform="rotate(-40 -4 -5)"
        />
      </symbol>
      <symbol id="necklace-cap" viewBox="-50 -50 100 100" overflow="visible">
        <rect
          x="-3.2"
          y="-10.5"
          width="6.4"
          height="21"
          rx="3.2"
          fill="url(#necklace-cap-gold)"
          stroke="#6b430d"
          strokeWidth="1.2"
        />
      </symbol>
      {(["pearl", "rose"] as const).map((body) => (
        <symbol
          key={body}
          id={`necklace-body-${body}`}
          viewBox="-50 -50 100 100"
          overflow="visible"
        >
          <circle r="36" fill={`url(#necklace-${body})`} />
          <circle r="36" fill="url(#necklace-luster)" />
          <ellipse
            cx="-15"
            cy="-23"
            rx="10"
            ry="5"
            fill="#fff"
            transform="rotate(-34 -15 -23)"
          />
        </symbol>
      ))}
      {(["lapis", "ruby"] as const).map((body) => (
        <symbol
          key={body}
          id={`necklace-body-${body}`}
          viewBox="-50 -50 100 100"
          overflow="visible"
        >
          <circle r="38" fill="url(#necklace-gold-rim)" />
          <circle r="33" fill="#4d3208" />
          <circle r="32" fill={`url(#necklace-${body})`} />
          <path
            d="M-26.5 -9A28 28 0 0 1 5 -27.5 40 40 0 0 0 -26.5 -9Z"
            fill="#fff"
            fillOpacity="0.5"
          />
        </symbol>
      ))}
    </defs>
  );
}

function BeadBody({
  number,
  given,
  separated,
}: Pick<TrialCell, "number" | "given" | "separated">) {
  const body = given
    ? separated
      ? "ruby"
      : "lapis"
    : separated
      ? "rose"
      : "pearl";
  return (
    <>
      <use
        href={`#necklace-body-${body}`}
        x={-50}
        y={-50}
        width={100}
        height={100}
      />
      <text
        className="necklace-num"
        x={-1}
        dy="0.355em"
        fill={given ? "#fffaf0" : separated ? "#a80f17" : "#1d2433"}
      >
        {number}
      </text>
    </>
  );
}

function runDelay(order: number, last: number): CSSProperties {
  return {
    animationDelay: `${CLEAR_RUN_START_MS + (CLEAR_RUN_MS * order) / last}ms`,
  };
}

type LinkProps = {
  link: NumberSnakeLink;
  cells: TrialFigureProps["cells"];
  fresh: boolean;
  /** 新しい玉の側から小玉が入る。 */
  fromEnd: boolean;
  /** 小さい数字の紐の上を渡るか。 */
  crossing: boolean;
  completed: boolean;
};

function Link({ link, cells, fresh, fromEnd, crossing, completed }: LinkProps) {
  const from = cells.get(link.number);
  const to = cells.get(link.number + 1);
  if (link.state !== "connected" || !from || !to) {
    return null;
  }
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const diagonal = dx !== 0 && dy !== 0;
  const at = (t: number) => ({ x: from.x + dx * t, y: from.y + dy * t });
  const length = Math.hypot(dx, dy);
  const [a, b] = [at(0.35), at(0.65)];
  const steps = diagonal ? [-22, 0, 22].map((d) => 0.5 + d / length) : [0.5];
  // 帯の向きが逆でも、小玉の照りは左上のままにする。
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const capAngle = Math.abs(angle) > 90 ? angle + 180 : angle;
  return (
    <g>
      {crossing && (
        <line
          x1={a.x}
          y1={a.y}
          x2={b.x}
          y2={b.y}
          stroke={completed ? "#1f5143" : VELVET_DEEP}
          strokeWidth="28"
          strokeLinecap="round"
        />
      )}
      <g className={fresh ? "necklace-taut" : undefined}>
        <line
          x1={from.x + 3}
          y1={from.y + 6}
          x2={to.x + 3}
          y2={to.y + 6}
          stroke="#04120f"
          strokeOpacity="0.5"
          strokeWidth="24"
        />
        <line
          x1={from.x}
          y1={from.y}
          x2={to.x}
          y2={to.y}
          stroke="#f6e3b0"
          strokeWidth="7"
        />
      </g>
      {[40 / length, 1 - 40 / length].map((t) => (
        <use
          key={t}
          href="#necklace-cap"
          className={fresh ? "necklace-taut" : undefined}
          x={-50}
          y={-50}
          width={100}
          height={100}
          transform={`translate(${at(t).x} ${at(t).y}) rotate(${capAngle})`}
        />
      ))}
      {steps.map((t, index) => {
        const { x, y } = at(t);
        const order = fromEnd ? steps.length - 1 - index : index;
        return (
          <g key={t} transform={`translate(${x} ${y})`}>
            <use
              href="#necklace-bead"
              x={-50}
              y={-50}
              width={100}
              height={100}
              className={fresh ? "necklace-pop" : undefined}
              style={
                fresh ? { animationDelay: `${40 + order * 30}ms` } : undefined
              }
            />
          </g>
        );
      })}
    </g>
  );
}

/** 端の数字に付く金の留め具。1本になったときだけ付く。 */
function Clasp({ x, y }: Pick<TrialCell, "x" | "y">) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="necklace-clasp">
        <circle r="46" fill="url(#necklace-gold-rim)" />
        <circle
          r="42.5"
          fill="none"
          stroke="#7a4f12"
          strokeWidth="5.5"
          strokeDasharray="0.1 12.61"
          strokeLinecap="round"
        />
        <circle
          r="42.5"
          fill="none"
          stroke="#fff0b8"
          strokeWidth="3.6"
          strokeDasharray="0.1 12.61"
          strokeLinecap="round"
        />
      </g>
    </g>
  );
}

/** 斜めの紐のうち、先に描いた紐の上を渡るもの。 */
function listCrossings(
  links: readonly NumberSnakeLink[],
  cells: TrialFigureProps["cells"],
): ReadonlySet<number> {
  const middles = new Set<string>();
  const crossings = new Set<number>();
  for (const { number, state } of links) {
    const from = cells.get(number);
    const to = cells.get(number + 1);
    if (state !== "connected" || !from || !to) {
      continue;
    }
    const middle = `${from.x + to.x},${from.y + to.y}`;
    if (middles.has(middle)) {
      crossings.add(number);
    }
    middles.add(middle);
  }
  return crossings;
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
  const last = links.length + 1;
  const beads = [...cells.values()].sort((a, b) => a.number - b.number);
  const crossings = listCrossings(links, cells);
  const ends = [cells.get(1), cells.get(last)].filter(
    (cell) => cell !== undefined,
  );
  return (
    <g className={clearing ? "necklace-run" : undefined}>
      <style>{css}</style>
      <Defs />
      {completed && (
        <rect
          className="necklace-late"
          width={size * 100}
          height={size * 100}
          rx={size * 5}
          fill="url(#necklace-spot)"
        />
      )}
      {emptyCells.map(({ row, column, x, y }) => (
        <use
          key={`${row}-${column}`}
          href="#necklace-empty"
          x={x - 50}
          y={y - 50}
          width={100}
          height={100}
        />
      ))}
      {completed && (
        <g clipPath="url(#necklace-board)">
          <clipPath id="necklace-board">
            <rect width={size * 100} height={size * 100} rx={size * 5} />
          </clipPath>
          {beads.map(({ number, x, y }) => (
            <circle
              key={number}
              className="necklace-halo"
              style={runDelay(number - 1, last)}
              cx={x}
              cy={y}
              r="96"
              fill="url(#necklace-halo)"
            />
          ))}
        </g>
      )}
      {links.map((link) => (
        <Link
          key={link.number}
          link={link}
          cells={cells}
          fresh={linkedNow.has(link.number)}
          fromEnd={!placedNow.has(link.number + 1)}
          crossing={crossings.has(link.number)}
          completed={completed}
        />
      ))}
      {completed && ends.map((cell) => <Clasp key={cell.number} {...cell} />)}
      {beads.map((cell) => {
        const { number, x, y, row, column, ringed } = cell;
        const linked = (strandLengthByNumber.get(number) ?? 1) > 1;
        return (
          <g
            key={`${number}-${row}-${column}`}
            transform={`translate(${x} ${y})`}
          >
            {!linked && <circle r="43" fill="url(#necklace-hollow)" />}
            <circle cx="4" cy="7" r="44" fill="url(#necklace-shadow)" />
            <g className={placedNow.has(number) ? "necklace-drop" : undefined}>
              <BeadBody {...cell} />
            </g>
            {ringed && (
              <circle r="43.5" fill="none" stroke={RING} strokeWidth="4.5" />
            )}
            {completed && (number === 1 || number === last) && (
              <use
                className="necklace-late"
                href="#necklace-glint"
                x={-50}
                y={-50}
                width={100}
                height={100}
              />
            )}
            {completed && (
              <circle
                className="necklace-flash"
                style={runDelay(number - 1, last)}
                r="50"
                fill="url(#necklace-glow)"
              />
            )}
          </g>
        );
      })}
    </g>
  );
}

function Piece({ number, selected }: TrialPieceProps) {
  return (
    <g transform="translate(50 50)">
      <circle cx="4" cy="7" r="44" fill="url(#necklace-shadow)" />
      <BeadBody number={number} given={false} separated={false} />
      {selected && <circle r="44" fill="none" stroke={RING} strokeWidth="5" />}
    </g>
  );
}

const velvet = {
  backgroundColor: VELVET,
  backgroundImage: `${velvetNap}, radial-gradient(ellipse at 30% 18%, #34695c 0%, ${VELVET} 52%, #143029 100%)`,
};

/** 土台が描く、広い画面の欄の空きとキーボードの居場所の色。 */
const padTones = {
  "--bead-hollow": "#10302a",
  "--bead-focus": "#fff6d8",
} as CSSProperties;

export const world: TrialWorld = {
  id: "necklace",
  label: "首飾り",
  Page: () => (
    <div
      className="size-full"
      style={{
        backgroundColor: "#e5dfd5",
        backgroundImage: `radial-gradient(ellipse 90% 60% at 34% 34%, rgb(255 255 255 / 0.6), transparent), ${linenWeave}`,
      }}
    />
  ),
  boardStyle: {
    ...velvet,
    ...padTones,
    boxShadow:
      "inset 0 3px 9px rgb(2 14 11 / 0.7), 0 0 0 1px #6d4a14, 0 0 0 2px #fbe9b0, 0 0 0 5px #c99b45, 0 0 0 6px #ecd08a, 0 0 0 6.5px #7d5617, 0 8px 18px 4px rgb(50 40 25 / 0.35)",
  },
  Figure,
  padStyle: {
    ...velvet,
    ...padTones,
    boxShadow:
      "inset 0 3px 8px rgb(2 14 11 / 0.75), 0 0 0 1px #6d4a14, 0 0 0 1.75px #fbe9b0, 0 0 0 3.5px #c99b45, 0 0 0 4px #7d5617, 0 4px 10px 2px rgb(50 40 25 / 0.28)",
  },
  Piece,
  clearMs: CLEAR_MS,
};
