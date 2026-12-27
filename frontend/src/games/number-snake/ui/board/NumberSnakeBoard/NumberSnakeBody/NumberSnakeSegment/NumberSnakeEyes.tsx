type NumberSnakeEyesProps = {
  /** 渡すと、目の縁だけを親の色で描く。 */
  outlineWidth?: number;
};

const eyeSides = [-1, 1] as const;
const EYE_RADIUS = 10.5;

/** 右を向いた頭の座標で描く両目。数字の飾りに見えないよう、頭の輪郭から張り出させる。 */
export function NumberSnakeEyes({ outlineWidth }: NumberSnakeEyesProps) {
  return eyeSides.map((side) => (
    <g key={side} transform={`translate(20 ${side * 26})`}>
      {outlineWidth === undefined ? (
        <>
          <circle r={EYE_RADIUS} className="fill-play-touch" />
          <circle cx="3" r="5.5" className="fill-play-given" />
        </>
      ) : (
        <circle r={EYE_RADIUS + outlineWidth} stroke="none" />
      )}
    </g>
  ));
}
