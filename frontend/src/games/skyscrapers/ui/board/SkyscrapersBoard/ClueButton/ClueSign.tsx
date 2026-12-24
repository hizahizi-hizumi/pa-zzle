import type { SkyscrapersSide } from "@/games/skyscrapers/puzzle/board";
import type { SkyscrapersClueState } from "@/games/skyscrapers/puzzle/rules";

type ClueSignProps = {
  side: SkyscrapersSide;
  clue: number;
  state: SkyscrapersClueState;
  viewed: boolean;
};

const SIGN_OUTLINE = "M3.5 3.5H18.5L26.5 14L18.5 24.5H3.5Z";
/** 手前の縁に見える厚み。どの向きの札でも、画面の下へずらす。 */
const SIGN_THICKNESS = 2;

type SignColors = { fill: string; ink: string; stroke?: string };

const pointingAngles = {
  left: 0,
  top: 90,
  right: 180,
  bottom: 270,
} as const satisfies Record<SkyscrapersSide, number>;

/** 尖った先の分だけ、数字を札の広い側へ寄せる。 */
const labelPlaces = {
  left: { x: 12.5, y: 14 },
  top: { x: 14, y: 12.5 },
  right: { x: 15.5, y: 14 },
  bottom: { x: 14, y: 15.5 },
} as const satisfies Record<SkyscrapersSide, { x: number; y: number }>;

function getSignColors(
  state: SkyscrapersClueState,
  viewed: boolean,
): SignColors {
  if (state === "unmatched") {
    return {
      fill: "var(--city-unmatched-sign)",
      ink: "var(--city-unmatched-ink)",
      stroke: viewed ? "var(--city-viewed-sign)" : undefined,
    };
  }
  return {
    fill: viewed ? "var(--city-viewed-sign)" : "var(--city-sign)",
    ink:
      viewed && state === "matched"
        ? "var(--city-matched-ink)"
        : "var(--city-sign-ink)",
  };
}

/**
 * 見る向きへ先の尖った札。
 * 見ているかと、合ったか合わないかは、両方が同時に読めるよう別の所の色で示す。
 */
export function ClueSign({ side, clue, state, viewed }: ClueSignProps) {
  const { fill, ink, stroke } = getSignColors(state, viewed);
  const label = labelPlaces[side];
  const rotation = `rotate(${pointingAngles[side]} 14 14)`;
  return (
    <svg
      aria-hidden="true"
      data-clue-sign={state}
      data-viewed={viewed || undefined}
      viewBox="0 0 28 28"
      className="block size-(--city-clue-sign) overflow-visible font-sans"
      opacity={state === "matched" && !viewed ? 0.4 : undefined}
    >
      {[fill, "var(--city-plate-edge-shade)"].map((edgeFill) => (
        <path
          key={edgeFill}
          data-sign-face={edgeFill === fill ? "" : undefined}
          d={SIGN_OUTLINE}
          transform={`translate(0 ${SIGN_THICKNESS}) ${rotation}`}
          fill={edgeFill}
          strokeWidth={0}
        />
      ))}
      <path
        data-sign-face=""
        d={SIGN_OUTLINE}
        transform={rotation}
        fill={fill}
        stroke={stroke ?? fill}
        strokeWidth={stroke ? 3 : 1.5}
        strokeLinejoin="round"
      />
      <text
        x={label.x}
        y={label.y}
        fontSize={17}
        fontWeight={800}
        textAnchor="middle"
        dominantBaseline="central"
        fill={ink}
      >
        {clue}
      </text>
    </svg>
  );
}
