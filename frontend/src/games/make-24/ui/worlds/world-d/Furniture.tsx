import {
  palette,
  toStyle,
  tubeRect,
} from "@/games/make-24/ui/worlds/world-d/scene";

/** 玉を転がらないように置く、わらの輪。 */
export function StrawRing({
  selected,
  called = false,
}: {
  selected: boolean;
  /** 先に玉を選ぶよう、輪で知らせる。 */
  called?: boolean;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="-50 -16 100 34"
      className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-[12%]"
      style={{ width: "35cqw" }}
    >
      <ellipse cx="5" cy="4" rx="45" ry="13" fill={palette.benchDark} />
      <ellipse
        rx="44"
        ry="13"
        fill={selected ? palette.redDark : palette.strawDark}
      />
      <ellipse
        cy="-1.5"
        rx="44"
        ry="11.5"
        fill={selected ? palette.red : called ? palette.label : palette.straw}
      />
      <ellipse cy="-1.5" rx="31" ry="6.5" fill={palette.benchDark} />
      <path
        d="M-40 1l7 -5M-32 5l7 -6M-21 8l6 -6M-8 9.6l5 -6M6 9.8l3 -6M19 8.4l1 -6M31 5.6l-2 -5M39 1.6l-5 -4M-34 -7l5 3M-18 -11l3 4M18 -11l-3 4M34 -7l-5 3"
        stroke={selected ? palette.redDark : palette.strawDark}
        strokeWidth="1.6"
      />
    </svg>
  );
}

const TUBE_VIEW_BOX = "0 0 185 410";

export function TubeBack() {
  return (
    <svg
      aria-hidden="true"
      viewBox={TUBE_VIEW_BOX}
      className="absolute overflow-visible"
      style={toStyle(tubeRect)}
    >
      <ellipse cx="116" cy="392" rx="106" ry="17" fill={palette.benchDark} />
      <path d="M2 20H183V200H2Z" fill="#5d412c" />
      <ellipse cx="92.5" cy="20" rx="90.5" ry="18" fill="#b08a60" />
      <ellipse cx="92.5" cy="21" rx="73" ry="12" fill={palette.ink} />
    </svg>
  );
}

/** 竹のたが。筒の面から出っ張らせず、まっすぐな筒に見せる。 */
const hoops = [58, 258, 274, 290, 358, 374] as const;

/** 打ち上げ筒。細長い木の筒を竹のたがで締め、入る玉の号数を巻いてある。 */
export function TubeFront() {
  return (
    <svg
      aria-hidden="true"
      viewBox={TUBE_VIEW_BOX}
      className="absolute"
      style={toStyle(tubeRect)}
    >
      <path
        d="M2 20C2 44 183 44 183 20V388C183 412 2 412 2 388Z"
        fill="#7d5a3c"
      />
      <path d="M2 20C4 30 24 35 48 37V405C24 403 4 398 2 388Z" fill="#94704c" />
      <path
        d="M140 37C162 35 181 30 183 20V388C181 398 162 403 140 405Z"
        fill="#5d412c"
      />
      <path
        d="M2 84C2 108 183 108 183 84V226C183 250 2 250 2 226Z"
        fill={palette.label}
      />
      <path
        d="M140 101C162 99 181 94 183 84V226C181 236 162 241 140 243Z"
        fill="#dccdb0"
      />
      {hoops.map((top) => (
        <g key={top} transform={`translate(0 ${top})`}>
          <path
            d="M2 0C2 24 183 24 183 0V8C183 32 2 32 2 8Z"
            fill={palette.straw}
          />
          <path
            d="M140 17C162 15 181 10 183 0V8C181 18 162 23 140 25Z"
            fill={palette.strawDark}
          />
        </g>
      ))}
    </svg>
  );
}
