import { WorldNumber } from "@/games/make-24/ui/worlds/WorldNumber";
import type { Make24WorldCard } from "@/games/make-24/ui/worlds/world-contract";
import {
  getBallRadius,
  palette,
} from "@/games/make-24/ui/worlds/world-d/scene";

type BallProps = {
  card: Make24WorldCard;
  /** 紙の貼り方を玉ごとに変える番号。 */
  pattern: number;
  selected?: boolean;
  /** 行き止まり。湿気て、明かりの当たらない色になる。 */
  damp?: boolean;
  /** 断られた。縄で縛られ、割れない。 */
  bound?: boolean;
};

const papers = [
  { x: 18, y: -6, width: 30, angle: 24, fill: palette.paperLight },
  { x: 60, y: -10, width: 27, angle: -18, fill: palette.paperDark },
  { x: 36, y: -8, width: 26, angle: 74, fill: palette.paper },
  { x: 42, y: -10, width: 30, angle: -62, fill: palette.paperLight },
  { x: 8, y: -12, width: 20, angle: -34, fill: palette.paperDark },
] as const;

/** 縄の上でも数を読めるように、紙の色で縁を取る。 */
const boundNumberEdge = [0, 45, 90, 135, 180, 225, 270, 315]
  .map((angle) => {
    const radian = (angle * Math.PI) / 180;
    return `${Math.cos(radian).toFixed(2)}cqw ${Math.sin(radian).toFixed(2)}cqw 0 ${palette.paperLight}`;
  })
  .join(", ");

const EXPRESSION_SIZE = 5;

/** 和紙を貼り重ねた花火玉。長さは盤面の幅に対する cqw で、中心が原点。 */
export function Ball({
  card,
  pattern,
  selected = false,
  damp = false,
  bound = false,
}: BallProps) {
  const radius = getBallRadius(card);
  const { expressionText } = card;
  const fractional = card.value.denominator !== 1;
  const id = `hanabi-ball-${pattern}-${card.numbers.length}`;
  const cord = selected ? palette.red : palette.straw;
  const expressionSize = expressionText
    ? Math.min(EXPRESSION_SIZE, 43 / (expressionText.length * 0.58))
    : 0;
  return (
    <span
      className="pointer-events-none absolute block"
      style={{ color: palette.ink }}
    >
      <svg
        aria-hidden="true"
        viewBox="-60 -66 120 126"
        className="absolute"
        style={{
          left: `${-radius * 1.2}cqw`,
          top: `${-radius * 1.32}cqw`,
          width: `${radius * 2.4}cqw`,
          height: `${radius * 2.52}cqw`,
          filter: damp ? "saturate(0.3) brightness(0.86)" : undefined,
        }}
      >
        <clipPath id={id}>
          <circle r="50" />
        </clipPath>
        <g transform={damp ? "rotate(16)" : undefined}>
          {/* 竜頭（吊るす輪）。 */}
          <path
            d="M-9 -46C-13 -66 13 -66 9 -46"
            fill="none"
            stroke={cord}
            strokeWidth="6"
          />
          {selected && <circle r="55" fill={palette.red} />}
          <circle r="50" fill={palette.paper} />
          <g clipPath={`url(#${id})`}>
            <g transform={`rotate(${pattern * 97})`}>
              {papers.map((paper) => (
                <rect
                  key={paper.angle}
                  x={paper.x - 50}
                  y={paper.y - 60}
                  width={paper.width}
                  height="140"
                  fill={paper.fill}
                  transform={`rotate(${paper.angle})`}
                />
              ))}
            </g>
          </g>
        </g>
        {/* 左上の明かりから遠い側の影。 */}
        <g clipPath={`url(#${id})`} fill={palette.paperShade}>
          <path opacity="0.35" d="M60 -30V60H-40C-10 60 40 40 38 -34Z" />
          <path opacity="0.55" d="M60 -6V60H-14C14 58 46 34 47 -10Z" />
        </g>
        {bound && (
          <g clipPath={`url(#${id})`}>
            <circle r="50" fill={palette.paperShade} opacity="0.6" />
            {[45, -45].map((angle) => (
              <g key={angle} transform={`rotate(${angle})`}>
                <rect
                  x="-52"
                  y="-8"
                  width="104"
                  height="16"
                  fill={palette.benchDark}
                />
                <rect
                  x="-52"
                  y="-8"
                  width="104"
                  height="11"
                  fill={palette.straw}
                />
                <path
                  d="M-46 3l6 -11M-34 3l6 -11M-22 3l6 -11M-10 3l6 -11M2 3l6 -11M14 3l6 -11M26 3l6 -11M38 3l6 -11"
                  stroke={palette.strawDark}
                  strokeWidth="2.5"
                />
              </g>
            ))}
          </g>
        )}
      </svg>
      <span
        className="absolute flex items-center justify-center font-extrabold"
        style={{
          left: `${-radius}cqw`,
          width: `${radius * 2}cqw`,
          top: `${expressionText ? -radius * (fractional ? 0.92 : 0.8) : -radius * 0.62}cqw`,
          height: `${radius * 1.24}cqw`,
          textShadow: bound ? boundNumberEdge : undefined,
          fontSize: `${expressionText ? (fractional ? 14.4 : 16.5) : 18.5}cqw`,
        }}
      >
        <WorldNumber value={card.value} maxWidthEm={fractional ? 1.75 : 1.62} />
      </span>
      {expressionText && (
        <span
          className="absolute flex -translate-x-1/2 items-center justify-center whitespace-nowrap font-bold leading-none"
          style={{
            top: `${radius * 0.4}cqw`,
            height: "7.4cqw",
            minWidth: `${radius * 1.5}cqw`,
            paddingInline: "2cqw",
            fontSize: `${expressionSize}cqw`,
            backgroundColor: damp ? "#d6d1c9" : palette.label,
          }}
        >
          {expressionText}
        </span>
      )}
    </span>
  );
}
