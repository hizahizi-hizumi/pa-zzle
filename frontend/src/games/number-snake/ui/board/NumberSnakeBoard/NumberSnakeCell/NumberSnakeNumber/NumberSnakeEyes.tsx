const eyeSides = [-1, 1] as const;

/** 右を向いた頭の座標で描く両目。 */
export function NumberSnakeEyes() {
  return eyeSides.map((side) => (
    <g key={side} transform={`translate(24 ${side * 19})`}>
      <circle r="7.5" fill="var(--snake-eye-white)" />
      <circle cx="2.2" r="4" fill="var(--snake-body-ink)" />
    </g>
  ));
}
