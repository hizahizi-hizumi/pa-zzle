import { useId } from "react";

/** 岸から数えた砂の筋の幅。広い順に重ね、1つおきに地の色へ戻して筋にする。 */
const rippleReaches = [
  { reach: 34, part: "ripple" },
  { reach: 27, part: "ground" },
  { reach: 18, part: "ripple" },
  { reach: 11, part: "ground" },
] as const;

const rakedSandClassNames = {
  calm: {
    fill: "fill-(--nurikabe-raked)",
    ground: "stroke-(--nurikabe-raked)",
    ripple: "stroke-(--nurikabe-ripple)",
  },
  violating: {
    fill: "fill-(--nurikabe-shu-raked)",
    ground: "stroke-(--nurikabe-shu-raked)",
    ripple: "stroke-(--nurikabe-shu-ripple)",
  },
} as const;

type RakedSandProps = {
  /** 筋の沿う岸。 */
  shorePath: string;
  /** 塗る範囲。 */
  areaPath: string;
  tone: keyof typeof rakedSandClassNames;
};

/** 岸に沿って熊手の筋を引いた砂。 */
export function RakedSand({ shorePath, areaPath, tone }: RakedSandProps) {
  const areaClipId = `${useId()}area`;
  const classNames = rakedSandClassNames[tone];
  return (
    <>
      <clipPath id={areaClipId}>
        <path d={areaPath} />
      </clipPath>
      <path d={areaPath} className={classNames.fill} />
      <g clipPath={`url(#${areaClipId})`} fill="none">
        {rippleReaches.map(({ reach, part }) => (
          <path
            key={reach}
            d={shorePath}
            strokeWidth={reach * 2}
            strokeLinejoin="round"
            className={classNames[part]}
          />
        ))}
      </g>
    </>
  );
}
