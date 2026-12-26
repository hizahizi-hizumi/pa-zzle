/** `lit` は、夜にテントの灯りを受けた木。 */
export type TreeTone = "normal" | "violated" | "lit";

const dayTree = {
  canopy: "fill-(--camp-canopy)",
  trunk: "fill-(--camp-trunk)",
} as const;

const toneClassNames = {
  normal: dayTree,
  violated: {
    canopy: "fill-play-wrong",
    trunk: "fill-(--camp-violated-shade)",
  },
  lit: dayTree,
} as const satisfies Record<TreeTone, { canopy: string; trunk: string }>;

type TreeShapeProps = {
  tone: TreeTone;
};

/** マスの中心を原点に、一辺 `CAMP_ICON_CELL_SPAN` のマスに描く木。`data-tree-standing` は、揺らす幹と枝葉の目印。 */
export function TreeShape({ tone }: TreeShapeProps) {
  const { canopy, trunk } = toneClassNames[tone];
  return (
    <g data-tree-standing="" style={{ transformOrigin: "0px 17px" }}>
      <path d="M-2.6 4h5.2v13h-5.2z" className={trunk} />
      <path
        d="M0-18.5a9.8 9.8 0 0 1 9.6 7.8A8.7 8.7 0 0 1 8.4 6.3H-8.4A8.7 8.7 0 0 1-9.6-10.7A9.8 9.8 0 0 1 0-18.5z"
        className={canopy}
      />
    </g>
  );
}
