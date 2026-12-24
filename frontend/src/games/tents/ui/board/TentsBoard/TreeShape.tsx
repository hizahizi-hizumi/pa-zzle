/** `lit` は、夜にテントの灯りを受けた木。 */
export type TreeTone = "normal" | "violated" | "lit";

const dayTree = {
  canopy: "fill-(--camp-canopy)",
  light: "fill-(--camp-canopy-light)",
  trunk: "fill-(--camp-trunk)",
} as const;

const toneClassNames = {
  normal: dayTree,
  violated: {
    canopy: "fill-(--camp-violated-shade)",
    light: "fill-(--camp-violated)",
    trunk: "fill-(--camp-violated-shade)",
  },
  lit: dayTree,
} as const satisfies Record<
  TreeTone,
  { canopy: string; light: string; trunk: string }
>;

type TreeShapeProps = {
  tone: TreeTone;
};

/** 一辺 100 の枠に描く木。`data-tree-standing` は、揺らす幹と枝葉の目印。 */
export function TreeShape({ tone }: TreeShapeProps) {
  const { canopy, light, trunk } = toneClassNames[tone];
  return (
    <>
      {/* 赤は昼の絵に重ねるので、影を二重に落とさない。 */}
      {tone === "normal" && (
        <ellipse
          cx="62"
          cy="89"
          rx="26"
          ry="6"
          className="fill-(--camp-sun-shadow)"
        />
      )}
      <g data-tree-standing="" style={{ transformOrigin: "50px 90px" }}>
        <rect x="44" y="64" width="12" height="26" rx="2" className={trunk} />
        <g className={canopy}>
          <circle cx="50" cy="32" r="22" />
          <circle cx="32" cy="52" r="20" />
          <circle cx="68" cy="52" r="20" />
        </g>
        <g className={light}>
          <circle cx="46" cy="28" r="16.5" />
          <circle cx="28.5" cy="48.5" r="15" />
          <circle cx="61" cy="46" r="13" />
        </g>
      </g>
    </>
  );
}
