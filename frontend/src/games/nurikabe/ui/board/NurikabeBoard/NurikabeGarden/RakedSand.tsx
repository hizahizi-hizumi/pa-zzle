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
  rippleShorePath: string;
  filledAreaPath: string;
  tone: keyof typeof rakedSandClassNames;
};

export function RakedSand({
  rippleShorePath,
  filledAreaPath,
  tone,
}: RakedSandProps) {
  const areaClipId = `${useId()}area`;
  const classNames = rakedSandClassNames[tone];
  return (
    <>
      <clipPath id={areaClipId}>
        <path d={filledAreaPath} />
      </clipPath>
      <path d={filledAreaPath} className={classNames.fill} />
      <g clipPath={`url(#${areaClipId})`} fill="none">
        {rippleReaches.map(({ reach, part }) => (
          <path
            key={reach}
            d={rippleShorePath}
            strokeWidth={reach * 2}
            strokeLinejoin="round"
            className={classNames[part]}
          />
        ))}
      </g>
    </>
  );
}
