import {
  getBox,
  getInnerGridPath,
  type TrialWorld,
} from "@/games/shikaku/ui/world-trial/trial-world";

const inks = [
  { paper: "#f8e3ab", ink: "#b9791c", soft: "#e4b75c" },
  { paper: "#cfe5f3", ink: "#2f6c9c", soft: "#86b7d8" },
  { paper: "#e2d6f0", ink: "#6f549c", soft: "#ad97cf" },
  { paper: "#dbe9c0", ink: "#4d7a2e", soft: "#98bd6d" },
  { paper: "#e6e6e2", ink: "#50585f", soft: "#a6adb2" },
  { paper: "#c9e9e2", ink: "#1f7a6d", soft: "#76bfb1" },
];

type Frame = { x: number; y: number; width: number; height: number };

/** 四角の大きさに合わせて伸びる、下に地面、上に空のある一色刷りの絵。 */
function Scene({
  frame: { x, y, width, height },
  kind,
}: {
  frame: Frame;
  kind: number;
}) {
  const colors = inks[kind]!;
  const bottom = y + height;
  const size = Math.min(width, height, 170);
  const middle = x + width / 2;
  switch (kind) {
    case 0:
      return (
        <>
          <circle
            cx={x + width * 0.72}
            cy={y + height * 0.34}
            r={size * 0.2}
            fill={colors.ink}
          />
          {[0, 1, 2].map((step) => (
            <path
              key={step}
              d={`M${x} ${bottom - size * (0.34 - step * 0.11)}Q${middle} ${bottom - size * (0.56 - step * 0.13)} ${x + width} ${bottom - size * (0.3 - step * 0.1)}V${bottom}H${x}Z`}
              fill={step % 2 ? colors.ink : colors.soft}
            />
          ))}
        </>
      );
    case 1:
      return (
        <>
          <path
            d={`M${x} ${bottom}L${middle - size * 0.12} ${bottom - size * 0.72}H${middle + size * 0.12}L${x + width} ${bottom}Z`}
            fill={colors.soft}
          />
          <path
            d={`M${middle - size * 0.12} ${bottom - size * 0.72}H${middle + size * 0.12}L${middle + size * 0.22} ${bottom - size * 0.5}l${-size * 0.12} ${-size * 0.06}l${-size * 0.1} ${size * 0.08}l${-size * 0.1} ${-size * 0.08}l${-size * 0.12} ${size * 0.06}Z`}
            fill="#ffffff"
          />
          <path
            d={`M${x} ${bottom - size * 0.14}h${width}v${size * 0.14}h${-width}Z`}
            fill={colors.ink}
          />
        </>
      );
    case 2:
      return (
        <>
          <circle
            cx={x + width * 0.3}
            cy={y + height * 0.32}
            r={size * 0.17}
            fill="#ffffff"
          />
          <circle
            cx={x + width * 0.3 + size * 0.08}
            cy={y + height * 0.32 - size * 0.04}
            r={size * 0.15}
            fill={colors.paper}
          />
          <path
            d={`M${x} ${bottom - size * 0.3}Q${x + width * 0.25} ${bottom - size * 0.5} ${middle} ${bottom - size * 0.28}T${x + width} ${bottom - size * 0.34}V${bottom}H${x}Z`}
            fill={colors.soft}
          />
          <path
            d={`M${x} ${bottom - size * 0.12}Q${middle} ${bottom - size * 0.32} ${x + width} ${bottom - size * 0.12}V${bottom}H${x}Z`}
            fill={colors.ink}
          />
        </>
      );
    case 3: {
      const count = Math.max(2, Math.round(width / 42));
      const step = width / count;
      return [0, 1].map((parity) => (
        <path
          key={parity}
          fill={parity ? colors.soft : colors.ink}
          d={Array.from({ length: count }, (_, index) => {
            const tall = size * (parity ? 0.55 : 0.72);
            return index % 2 === parity
              ? `M${x + step * (index + 0.5)} ${bottom - tall}l${step * 0.46} ${tall}h${-step * 0.92}Z`
              : "";
          }).join("")}
        />
      ));
    }
    case 4: {
      const count = Math.max(3, Math.round(width / 26));
      const step = width / count;
      return [0, 1].map((parity) => (
        <path
          key={parity}
          fill={parity ? colors.soft : colors.ink}
          d={Array.from({ length: count }, (_, index) => {
            const tall = size * ([0.4, 0.62, 0.34, 0.7, 0.48][index % 5] ?? 0);
            return index % 2 === parity
              ? `M${x + step * index} ${bottom - tall}h${step - 2}V${bottom}h${2 - step}Z`
              : "";
          }).join("")}
        />
      ));
    }
    default:
      return [0, 1, 2, 3].map((step) => (
        <path
          key={step}
          transform={`translate(0 ${bottom - size * (0.52 - step * 0.14)})`}
          d={`M${x} 0${Array.from({ length: Math.ceil(width / 40) }, () => "q10 -14 20 0t20 0").join("")}`}
          fill="none"
          stroke={step % 2 ? colors.soft : colors.ink}
          strokeWidth="7"
        />
      ));
  }
}

function listHoles({ x, y, width, height }: Frame) {
  const along = (length: number) => {
    const count = Math.round(length / 20);
    return Array.from(
      { length: count },
      (_, index) => ((index + 0.5) * length) / count,
    );
  };
  return [
    ...along(width).flatMap((d) => [
      [x + d, y],
      [x + d, y + height],
    ]),
    ...along(height).flatMap((d) => [
      [x, y + d],
      [x + width, y + d],
    ]),
  ].map(([cx = 0, cy = 0]) => ({ cx, cy }));
}

const GAP = "#8d9c8f";

export const stampWorld: TrialWorld = {
  label: "切手",
  page: { backgroundColor: "#c3cec2" },
  rim: { backgroundColor: "#fffdf6" },
  finishRim: {
    borderColor: "#39443b",
    outline: "2px solid #d9caa0",
    outlineOffset: -10,
  },
  draft: { line: "#ffffff", edge: "#20302a", wash: "#2f6c9c33" },
  clue: {
    ground: { fill: "#3a4139" },
    piece: { fill: "#1d2420", halo: "#ffffff" },
    violated: { fill: "#ffffff" },
  },
  Defs: () => (
    <pattern
      id="tw-stamp-holes"
      width="100"
      height="100"
      patternUnits="userSpaceOnUse"
    >
      {[10, 30, 50, 70, 90].flatMap((d) => [
        <circle key={`h${d}`} cx={d} cy="0" r="4.5" fill={GAP} />,
        <circle key={`g${d}`} cx={d} cy="100" r="4.5" fill={GAP} />,
        <circle key={`v${d}`} cx="0" cy={d} r="4.5" fill={GAP} />,
        <circle key={`w${d}`} cx="100" cy={d} r="4.5" fill={GAP} />,
      ])}
    </pattern>
  ),
  Ground: ({ board: { rows, columns } }) => (
    <>
      <rect width={columns * 100} height={rows * 100} fill="#fbf7ea" />
      <rect
        width={columns * 100}
        height={rows * 100}
        fill="url(#tw-stamp-holes)"
      />
    </>
  ),
  Piece: ({ rectangle, kind }) => {
    const paper = getBox(rectangle, 5);
    const picture = getBox(rectangle, 17);
    const colors = inks[kind]!;
    return (
      <>
        <rect {...getBox(rectangle, -2)} fill={GAP} />
        <rect {...paper} x={paper.x + 2} y={paper.y + 3} fill="#6c7a6e" />
        <rect {...paper} fill="#fffdf6" />
        {listHoles(paper).map(({ cx, cy }) => (
          <circle key={`${cx}:${cy}`} cx={cx} cy={cy} r="5" fill={GAP} />
        ))}
        <rect {...picture} fill={colors.paper} />
        <svg
          {...picture}
          viewBox={`${picture.x} ${picture.y} ${picture.width} ${picture.height}`}
          aria-hidden="true"
        >
          <Scene frame={picture} kind={kind} />
        </svg>
        <rect {...picture} fill="none" stroke={colors.ink} strokeWidth="3" />
      </>
    );
  },
  Violated: ({ rectangle }) => {
    const paper = getBox(rectangle, 5);
    return (
      <>
        <rect {...getBox(rectangle, -2)} fill={GAP} />
        <rect {...paper} fill="#c93226" />
        {listHoles(paper).map(({ cx, cy }) => (
          <circle key={`${cx}:${cy}`} cx={cx} cy={cy} r="5" fill={GAP} />
        ))}
        <svg
          {...paper}
          viewBox={`${paper.x} ${paper.y} ${paper.width} ${paper.height}`}
          aria-hidden="true"
        >
          <path
            d={Array.from(
              { length: Math.ceil((paper.width + paper.height) / 40) },
              (_, index) =>
                `M${paper.x + index * 40} ${paper.y}l${-paper.height} ${paper.height}`,
            ).join("")}
            stroke="#e07468"
            strokeWidth="6"
          />
        </svg>
        <path
          d={getInnerGridPath(rectangle)}
          stroke="#ffd9d3"
          strokeWidth="9"
          strokeDasharray="0 20"
          strokeDashoffset="-10"
          strokeLinecap="round"
        />
      </>
    );
  },
  Finish: ({ board: { rows, columns } }) => {
    const r = Math.min(rows, columns) * 17;
    const cx = columns * 66;
    const cy = rows * 34;
    return (
      <g fill="none" stroke="#1f2a33" strokeWidth="9" opacity=".62">
        <circle cx={cx} cy={cy} r={r} />
        <circle cx={cx} cy={cy} r={r * 0.62} />
        {[-0.45, -0.15, 0.15, 0.45].map((d) => (
          <path
            key={d}
            d={`M${cx - r * 1.1} ${cy + r * d}${"q-20 -22 -40 0t-40 0".repeat(Math.max(1, Math.round((cx - r * 1.1) / 90)))}`}
          />
        ))}
      </g>
    );
  },
  enter(element) {
    element.animate(
      [
        { transform: "translateY(0) rotate(0)" },
        {
          transform: "translateY(-5px) rotate(1.6deg) scale(1.03)",
          offset: 0.4,
        },
        { transform: "translateY(0) rotate(0)" },
      ],
      { duration: 280, easing: "ease-out" },
    );
  },
};
