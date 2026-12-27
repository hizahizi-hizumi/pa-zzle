import { V } from "@/games/number-snake/ui/board/board-geometry";

type NumberSnakeEyesProps = {
  /** 渡すと、目の縁だけを親の色で描く。 */
  outlineWidth?: number;
};

const eyeSides = [-1, 1] as const;
const EYE_RADIUS = V === "now" ? 10.5 : 6.5;

/** 右を向いた頭の座標で描く両目。数字の飾りに見えないよう、頭の輪郭から張り出させる。 */
export function NumberSnakeEyes({ outlineWidth }: NumberSnakeEyesProps) {
  return eyeSides.map((side) => (
    <g
      key={side}
      transform={`translate(${V === "now" ? 20 : 33} ${side * (V === "now" ? 26 : 11.5)})`}
    >
      {outlineWidth === undefined ? (
        <>
          <circle r={EYE_RADIUS} className="fill-play-touch" />
          <circle
            cx={V === "now" ? 3 : 1.5}
            r={V === "now" ? 5.5 : 3.4}
            className="fill-play-given"
          />
        </>
      ) : (
        <circle r={EYE_RADIUS + outlineWidth} stroke="none" />
      )}
    </g>
  ));
}
