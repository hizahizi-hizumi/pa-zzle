// 44px のマスで、行き止まりの丸から3px 張り出す大きさ。水の出る所が行き止まりのときも、ほかの行き止まりと見分けられる。
const SOURCE_RADIUS = 0.27;

const dropPath =
  "M0 -.17C.06 -.08 .11 -.02 .11 .05A.11 .11 0 0 1 -.11 .05C-.11 -.02 -.06 -.08 0 -.17Z";

/** 水の出る所のしずく。マスの真ん中を原点に描く。 */
export function SourceMark() {
  return (
    <>
      <circle r={SOURCE_RADIUS} className="fill-play-own" />
      <path d={dropPath} className="fill-play-touch" />
    </>
  );
}
