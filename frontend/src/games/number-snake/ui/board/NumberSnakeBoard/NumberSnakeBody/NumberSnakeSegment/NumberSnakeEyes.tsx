const eyeSides = [-1, 1] as const;

/** 右を向いた頭の座標で描く両目。 */
export function NumberSnakeEyes() {
  return eyeSides.map((side) => (
    <g key={side} transform={`translate(25 ${side * 18.5})`}>
      <circle r="8.5" className="fill-play-touch" />
      <circle cx="2.5" r="4.5" className="fill-play-given" />
    </g>
  ));
}
