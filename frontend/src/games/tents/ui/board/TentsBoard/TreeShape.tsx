export type TreeTone = "normal" | "violated";

const toneClassNames = {
  normal: "fill-play-fixed",
  violated: "fill-play-touch",
} as const satisfies Record<TreeTone, string>;

type TreeShapeProps = {
  tone: TreeTone;
};

/** マスの中心を原点に、一辺 `CAMP_ICON_CELL_SPAN` のマスに描く木。`data-tree-standing` は、揺らす幹と枝葉の目印。 */
export function TreeShape({ tone }: TreeShapeProps) {
  return (
    <g
      data-tree-standing=""
      className={toneClassNames[tone]}
      style={{ transformOrigin: "0px 17px" }}
    >
      <path d="M-3 3H3V17H-3zM-7-4H7V7H-7z" />
      <circle cy={-9.2} r={9} />
      <circle cx={-8} cy={-0.8} r={8} />
      <circle cx={8} cy={-0.8} r={8} />
    </g>
  );
}
