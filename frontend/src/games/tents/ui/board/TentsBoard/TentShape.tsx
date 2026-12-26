/** `lit` は、夜に中の灯りで光るテント。 */
export type TentTone = "normal" | "violated" | "lit";

const toneClassNames = {
  normal: { cloth: "fill-(--camp-tent)", door: "fill-(--camp-tent-door)" },
  violated: {
    cloth: "fill-play-wrong",
    door: "fill-(--camp-violated-shade)",
  },
  lit: { cloth: "fill-(--camp-lit-tent)", door: "fill-(--camp-lamp)" },
} as const satisfies Record<TentTone, { cloth: string; door: string }>;

type TentShapeProps = {
  tone: TentTone;
};

const originStyle = { transformOrigin: "0px 16.5px" };

/** マスの中心を原点に、一辺 `CAMP_ICON_CELL_SPAN` のマスに描くテント。`data-tent-part` は、張る動きが部分ごとに動かす目印。 */
export function TentShape({ tone }: TentShapeProps) {
  const { cloth, door } = toneClassNames[tone];
  return (
    <>
      <path
        data-tent-part="poles"
        style={originStyle}
        d="M-3.2-18.5L0-13L3.2-18.5"
        className="fill-none stroke-play-line"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <g data-tent-part="cloth" style={originStyle}>
        <path
          d="M0-14Q6 2.5 16.5 16.5H-16.5Q-6 2.5 0-14z"
          className={`stroke-play-line stroke-(length:--border-width-play-line) [vector-effect:non-scaling-stroke] ${cloth}`}
          strokeLinejoin="round"
        />
        <path d="M0-4Q2 8 7 16H-7Q-2 8 0-4z" className={door} />
      </g>
    </>
  );
}
