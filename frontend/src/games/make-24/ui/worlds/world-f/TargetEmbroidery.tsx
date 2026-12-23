import {
  type Suit,
  suitPaths,
} from "@/games/make-24/ui/worlds/world-f/SuitPip";
import { tableColors } from "@/games/make-24/ui/worlds/world-f/table-colors";
import { targetRect } from "@/games/make-24/ui/worlds/world-f/table-layout";
import { suits } from "@/games/make-24/ui/worlds/world-f/use-suits";

/** 角で糸の向きが変わる字は、向きごとに線を分けて重ねる。 */
const digits = [
  {
    x: 35.2,
    paths: [
      "M1.2 5C1.2 2.2 3.1 .8 5.8 .8C8.6 .8 10.4 2.6 10.4 5.1C10.4 8.6 5.6 11.4 1 15.6",
      "M-.4 16.2H11.4",
    ],
  },
  { x: 51.6, paths: ["M9 -.2L.4 11.4", "M8.6 17.8V-.8", "M-1.2 11.8H12.4"] },
];

const suitX = [6.4, 16.4, 83.6, 93.6];

/** 芯の線に直角な糸を並べた、サテンステッチの線。 */
function SatinStroke({ path, width }: { path: string; width: number }) {
  return (
    <g fill="none" strokeLinejoin="round">
      <path
        d={path}
        stroke="rgb(6 24 19 / 0.5)"
        strokeWidth={width}
        transform="translate(.35 .5)"
      />
      <path d={path} stroke={tableColors.goldThreadShade} strokeWidth={width} />
      <path
        d={path}
        stroke={tableColors.goldThread}
        strokeWidth={width}
        strokeDasharray=".52 .16"
      />
    </g>
  );
}

const frame = {
  x: targetRect.left + 0.5,
  y: 0.5,
  width: targetRect.width - 1,
  height: targetRect.height - 1,
  rx: 3,
  fill: "none",
};

type TargetEmbroideryProps = {
  /** スートの刺しゅうを金に変える順番。クリアするまでは空。 */
  litSuits: readonly Suit[];
  finished: boolean;
  still: boolean;
};

/** 卓の布に刺しゅうした、札1枚分の目標の枠。 */
export function TargetEmbroidery({
  litSuits,
  finished,
  still,
}: TargetEmbroideryProps) {
  return (
    <svg
      viewBox={`0 0 100 ${targetRect.height}`}
      role="img"
      aria-label={finished ? "24ができた" : "目標の24"}
      className="absolute inset-x-0 top-0 w-full overflow-visible"
      style={{ height: `${targetRect.height}cqw` }}
    >
      <rect
        {...frame}
        stroke="rgb(6 24 19 / 0.45)"
        strokeWidth=".9"
        strokeDasharray="2.2 1"
        transform="translate(.25 .4)"
      />
      <rect
        {...frame}
        stroke={tableColors.goldThread}
        strokeWidth=".9"
        strokeDasharray="2.2 1"
      />
      {digits.map(({ x, paths }) => (
        <g key={x} transform={`translate(${x} 5.4)`}>
          {paths.map((path) => (
            <SatinStroke key={path} path={path} width={3.2} />
          ))}
        </g>
      ))}
      {suits.map((suit, index) => {
        const order = litSuits.indexOf(suit);
        return (
          <g
            key={suit}
            transform={`translate(${suitX[index]! - 3.6} 10.4) scale(.36)`}
            fill="none"
            strokeLinejoin="round"
            strokeWidth="2"
            strokeDasharray="3.4 1.7"
          >
            <path d={suitPaths[suit]} stroke={tableColors.feltThread} />
            {order >= 0 && (
              <path
                d={suitPaths[suit]}
                stroke={tableColors.goldBright}
                fill={tableColors.goldThread}
                className={still ? undefined : "table-thread-lit"}
                style={{ animationDelay: `${700 + order * 100}ms` }}
              />
            )}
          </g>
        );
      })}
      {finished && (
        <>
          <mask
            id="table-thread-mask"
            maskUnits="userSpaceOnUse"
            x="0"
            y="-3"
            width="100"
            height="34"
          >
            <rect
              {...frame}
              stroke="white"
              strokeWidth="4"
              pathLength={1}
              strokeDasharray="1 1"
              className={still ? undefined : "table-thread-run"}
            />
          </mask>
          <rect
            {...frame}
            stroke={tableColors.goldBright}
            strokeWidth="1.3"
            strokeDasharray="2.2 1"
            mask="url(#table-thread-mask)"
          />
        </>
      )}
    </svg>
  );
}
