/** `lit` は、夜に中の灯りで光るテント。 */
export type TentTone = "normal" | "violated" | "lit";

const toneClassNames = {
  normal: {
    cloth: "fill-(--camp-tent)",
    shade: "fill-(--camp-tent-shade)",
    door: "fill-(--camp-tent-door)",
  },
  violated: {
    cloth: "fill-(--camp-violated)",
    shade: "fill-(--camp-violated-shade)",
    door: "fill-(--camp-tent-door)",
  },
  lit: {
    cloth: "fill-(--camp-lit-tent)",
    shade: "fill-(--camp-lit-tent-shade)",
    door: "fill-(--camp-lamp)",
  },
} as const satisfies Record<
  TentTone,
  { cloth: string; shade: string; door: string }
>;

type TentShapeProps = {
  tone: TentTone;
};

/** 一辺 100 の枠に描くテント。`data-tent-part` は、張る動きが部分ごとに動かす目印。 */
export function TentShape({ tone }: TentShapeProps) {
  const { cloth, shade, door } = toneClassNames[tone];
  return (
    <>
      {/* 赤は昼の絵に重ねるので、影を二重に落とさない。 */}
      {tone === "normal" && (
        <path
          data-tent-part="shadow"
          d="M10 82H92L104 91H24Z"
          className="fill-(--camp-sun-shadow)"
        />
      )}
      <path
        data-tent-part="pegs"
        d="M10 82 4 88M90 82 96 88"
        className="fill-none stroke-(--camp-trunk)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        data-tent-part="poles"
        style={{ transformOrigin: "50px 82px" }}
        d="M44 12 50 20 56 12M50 20V78"
        className="fill-none stroke-(--camp-trunk)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <g data-tent-part="cloth" style={{ transformOrigin: "50px 82px" }}>
        <path d="M50 18 92 82H8Z" className={cloth} />
        <path d="M50 18 92 82H66L50 36Z" className={shade} />
        <path d="M50 36 66 82H34Z" className={door} />
      </g>
    </>
  );
}
